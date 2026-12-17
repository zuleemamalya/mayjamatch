# -*- coding: utf-8 -*-
"""
Get the night's customers out of Supabase and into files Madonna can use.

Run it the morning after:

    export SUPABASE_SERVICE_KEY='...'        # Supabase dashboard, see below
    python3 tools/export-contacts.py

Three files land in ./export/ :

    mayja-mailing-list.csv        people who said yes. Import this to GoDaddy.
    mayja-subscription-interest.csv   the January subscription-box list.
    mayja-sales.csv               every sale, for her records. NOT a mailing list.
    mayja-guest-notes.csv         ticket buyers and what sellers learned about
                                  them on the night. NOT a mailing list either:
                                  buying a ticket is not permission to email.

THE ONE RULE THIS SCRIPT ENFORCES
---------------------------------
Buying something is not permission to email someone. A guest who bought but
left the box unticked appears in the sales file and nowhere else. The mailing
list is built only from people who actually said yes, and the code refuses to
widen that even if someone later asks it to -- see `is_mailable`.

WHERE THE KEY COMES FROM
------------------------
Supabase dashboard -> Project Settings -> API -> `service_role` key.

That key can read everything, so it is never written into this repository and
never shipped to a phone. It lives in your shell for as long as the export
takes. The key the app carries cannot do this: `orders` and `contacts` are
insert-only, with no policy that reads a customer back out. That is deliberate,
and it is why the export needs a different key and a human running it.
"""

import csv
import json
import os
import sys
import urllib.error
import urllib.request
from collections import OrderedDict

PROJECT_URL = 'https://pmkoeojapfedsixyvwto.supabase.co'
EVENT = 'red-hot-holiday-2026'
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'export')


# --------------------------------------------------------------------- fetch

def fetch(table, key):
    """Pull every row for the event. Paged, because PostgREST caps a response."""
    rows, step, offset = [], 1000, 0
    while True:
        url = '%s/rest/v1/%s?event=eq.%s&order=created_at.asc' % (PROJECT_URL, table, EVENT)
        req = urllib.request.Request(url, headers={
            'apikey': key,
            'Authorization': 'Bearer ' + key,
            'Range-Unit': 'items',
            'Range': '%d-%d' % (offset, offset + step - 1),
        })
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                batch = json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            body = e.read().decode('utf-8', 'replace')[:400]
            sys.exit('\n%s: HTTP %s\n%s\n\nIs SUPABASE_SERVICE_KEY the service_role key?\n'
                     % (table, e.code, body))
        rows.extend(batch)
        if len(batch) < step:
            return rows
        offset += step


# ----------------------------------------------------------------- transform

def split_name(full):
    """GoDaddy wants first and last separately. One word means one word."""
    parts = (full or '').strip().split()
    if not parts:
        return '', ''
    if len(parts) == 1:
        return parts[0], ''
    return parts[0], ' '.join(parts[1:])


def norm_email(v):
    return (v or '').strip().lower()


def norm_phone(v):
    """Digits only, so 410-555-0100 and (410) 555 0100 are one person."""
    d = ''.join(c for c in (v or '') if c.isdigit())
    if len(d) == 11 and d.startswith('1'):
        d = d[1:]
    return d


def is_mailable(rec):
    """
    The only gate on the mailing list.

    True when the person actively said yes to hearing from Madonna, either by
    ticking the list or by asking about the subscription box. A purchase on its
    own is not consent and never makes this true.
    """
    return bool(rec.get('marketing_opt_in')) or bool(rec.get('subscription_interest'))


def people(contacts, orders):
    """
    One row per human, merged on email, then phone.

    Someone who bought twice, or bought and separately signed up, is one person
    with one email in the export -- importing duplicates into a mailing tool is
    how a customer gets the same message three times.
    """
    merged = OrderedDict()

    def key_for(email, phone):
        return ('e:' + email) if email else (('p:' + phone) if phone else None)

    def touch(src, name, email, phone, opt_in, sub):
        k = key_for(norm_email(email), norm_phone(phone))
        if not k:
            return None
        rec = merged.get(k)
        if rec is None:
            rec = {
                'name': (name or '').strip(),
                'email': norm_email(email),
                'phone': norm_phone(phone),
                'marketing_opt_in': False,
                'subscription_interest': False,
                'orders': 0,
                'spent': 0.0,
                'items': [],
                'devices': set(),
            }
            merged[k] = rec
        # keep the longest name we have seen: "Nia" loses to "Nia Carter"
        if name and len(name.strip()) > len(rec['name']):
            rec['name'] = name.strip()
        if not rec['email'] and email:
            rec['email'] = norm_email(email)
        if not rec['phone'] and phone:
            rec['phone'] = norm_phone(phone)
        rec['marketing_opt_in'] = rec['marketing_opt_in'] or bool(opt_in)
        rec['subscription_interest'] = rec['subscription_interest'] or bool(sub)
        return rec

    for c in contacts:
        touch('contact', c.get('name'), c.get('email'), c.get('phone'),
              c.get('marketing_opt_in'), c.get('subscription_interest'))

    for o in orders:
        rec = touch('order', o.get('customer_name'), o.get('customer_email'),
                    o.get('customer_phone'), o.get('marketing_opt_in'),
                    o.get('subscription_interest'))
        if rec is None:
            continue   # anonymous sale: counted in the sales file, not a person
        rec['orders'] += 1
        rec['spent'] += float(o.get('total') or 0)
        for it in (o.get('items') or []):
            rec['items'].append('%s x%s' % (it.get('n') or it.get('id'), it.get('qty') or 1))
        if o.get('device_label'):
            rec['devices'].add(o['device_label'])

    return list(merged.values())


# ------------------------------------------------------------------- writing

def write_csv(path, header, rows):
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:   # BOM: Excel
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    return len(rows)


def money(v):
    return '%.2f' % float(v or 0)


def guest_rows(key):
    """The guest book: ticket buyers, and what a seller noted about each."""
    guests = fetch('guests', key)
    notes = {n['guest_id']: n for n in fetch('guest_notes', key)}
    out = []
    for g in guests:
        n = notes.get(g['id']) or {}
        out.append({
            'name': (g.get('full_name') or '').strip(),
            'email': norm_email(g.get('email')),
            'phone': norm_phone(g.get('phone')),
            'party': g.get('party_size') or 1,
            'ticket': g.get('ticket_ref') or '',
            'likes': ', '.join(n.get('likes') or []),
            'note': (n.get('note') or '').strip(),
            'noted_at': (n.get('device_label') or ''),
        })
    return out


def run(contacts, orders, out_dir, guests=None):
    os.makedirs(out_dir, exist_ok=True)
    folk = people(contacts, orders)

    guests = guests or []
    # What a seller learned belongs with that person wherever we already have
    # permission to write to them, but it never creates that permission. A
    # ticket buyer who never opted in stays out of the mailing list.
    by_email = {}
    for gst in guests:
        if gst['email'] and (gst['likes'] or gst['note']):
            by_email[gst['email']] = gst
    for p in folk:
        g = by_email.get(p['email'])
        if g:
            p['likes'] = g['likes']
            p['guest_note'] = g['note']

    mailable = [p for p in folk if is_mailable(p) and p['email']]
    rows = []
    for p in mailable:
        first, last = split_name(p['name'])
        rows.append([
            p['email'], first, last, p['phone'],
            'yes' if p['subscription_interest'] else '',
            p['orders'] or '', money(p['spent']) if p['orders'] else '',
            '; '.join(p['items']),
            p.get('likes', ''), p.get('guest_note', ''),
        ])
    n_list = write_csv(os.path.join(out_dir, 'mayja-mailing-list.csv'),
                       ['Email', 'First Name', 'Last Name', 'Phone',
                        'Subscription Interest', 'Orders', 'Spent', 'Bought',
                        'Likes', 'Noted on the night'], rows)

    subs = [p for p in folk if p['subscription_interest'] and p['email']]
    rows = []
    for p in subs:
        first, last = split_name(p['name'])
        rows.append([p['email'], first, last, p['phone'], money(p['spent'])])
    n_sub = write_csv(os.path.join(out_dir, 'mayja-subscription-interest.csv'),
                      ['Email', 'First Name', 'Last Name', 'Phone', 'Spent on the night'], rows)

    rows = []
    for o in orders:
        items = '; '.join('%s x%s @ $%s' % (it.get('n') or it.get('id'),
                                            it.get('qty') or 1, it.get('unit') or '')
                          for it in (o.get('items') or []))
        rows.append([
            (o.get('created_at') or '')[:19].replace('T', ' '),
            o.get('customer_name') or '', o.get('customer_email') or '',
            o.get('customer_phone') or '', o.get('item_count') or 0,
            money(o.get('total')), o.get('payment_method') or '',
            o.get('device_label') or '', items,
        ])
    n_sales = write_csv(os.path.join(out_dir, 'mayja-sales.csv'),
                        ['When', 'Name', 'Email', 'Phone', 'Items', 'Total',
                         'Paid by', 'Station', 'What they bought'], rows)

    rows = [[g['name'], g['email'], g['phone'], g['party'], g['ticket'],
             g['likes'], g['note'], g['noted_at']] for g in guests]
    n_guests = write_csv(os.path.join(out_dir, 'mayja-guest-notes.csv'),
                         ['Name', 'Email', 'Phone', 'Party', 'Ticket',
                          'Likes', 'Note', 'Noted at'], rows)

    # ------------------------------------------------------------- summary
    gross = sum(float(o.get('total') or 0) for o in orders)
    sold = {}
    for o in orders:
        for it in (o.get('items') or []):
            n = it.get('n') or it.get('id')
            sold[n] = sold.get(n, 0) + int(it.get('qty') or 1)
    by_pay = {}
    for o in orders:
        m = o.get('payment_method') or 'unrecorded'
        by_pay[m] = by_pay.get(m, 0) + float(o.get('total') or 0)

    declined = len([p for p in folk if not is_mailable(p)])
    # Said yes but gave only a phone number: they cannot go into an email tool,
    # and they must not disappear without anyone being told.
    no_email = [p for p in folk if is_mailable(p) and not p['email']]

    print('')
    print('  Sales            %d, $%s' % (len(orders), money(gross)))
    print('  People           %d' % len(folk))
    print('  Mailing list     %d  -> mayja-mailing-list.csv' % n_list)
    print('  Subscription box %d  -> mayja-subscription-interest.csv' % n_sub)
    print('  Sales records    %d  -> mayja-sales.csv' % n_sales)
    if guests:
        noted = len([g for g in guests if g['likes'] or g['note']])
        print('  Guest book       %d  -> mayja-guest-notes.csv  (%d with notes)'
              % (n_guests, noted))
    if declined:
        print('  Not on the list  %d  (bought, did not opt in -- left out on purpose)' % declined)
    if no_email:
        print('')
        print('  %d said yes but left no email, so they are not in the import:' % len(no_email))
        for p in no_email:
            print('      %-22s %s' % (p['name'] or '(no name)', p['phone'] or '(no phone)'))
        print('      Reach them by text, or ask Madonna how she wants them handled.')
    if by_pay:
        print('')
        print('  Taken by: ' + ', '.join('%s $%s' % (k, money(v))
                                         for k, v in sorted(by_pay.items(), key=lambda x: -x[1])))
    if sold:
        top = sorted(sold.items(), key=lambda x: -x[1])[:5]
        print('  Best sellers: ' + ', '.join('%s (%d)' % (n, q) for n, q in top))
    print('')
    return {'people': len(folk), 'mailing': n_list, 'subs': n_sub, 'sales': n_sales}


def main():
    out_dir = os.path.abspath(OUT_DIR)

    # --from-json lets the transform be exercised without touching the database
    if '--from-json' in sys.argv:
        src = sys.argv[sys.argv.index('--from-json') + 1]
        with open(src, encoding='utf-8') as f:
            blob = json.load(f)
        run(blob.get('contacts', []), blob.get('orders', []), out_dir,
            blob.get('guests', []))
        return

    key = os.environ.get('SUPABASE_SERVICE_KEY', '').strip()
    if not key:
        sys.exit(__doc__ + '\nSUPABASE_SERVICE_KEY is not set.\n')
    if key.startswith('sb_publishable') or key.startswith('eyJ') is False and 'service' not in key:
        print('  note: that does not look like a service_role key; if the next step '
              'returns nothing, that is why\n')

    print('  reading %s ...' % PROJECT_URL)
    contacts = fetch('contacts', key)
    orders = fetch('orders', key)
    guests = guest_rows(key)
    run(contacts, orders, out_dir, guests)
    print('  files are in %s' % out_dir)


if __name__ == '__main__':
    main()
