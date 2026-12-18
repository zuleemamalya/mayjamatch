# -*- coding: utf-8 -*-
"""
Load the ticket buyers into the guest book.

    export SUPABASE_SERVICE_KEY='...'        # Supabase dashboard, Settings, API
    python3 tools/import-guests.py path/to/guests.csv

It reads almost any export: the column names vary between ticketing tools, so
it looks for the usual spellings rather than demanding an exact header. Run it
with --dry-run first to see what it found before anything is written.

Re-running is safe. A row with a ticket reference updates the matching guest
rather than adding a second copy, so you can re-export after late sales and
import again. Anything already noted about a guest is left alone.

That rests on a unique index over (event, ticket_ref) -- added 18 December,
because nothing had been enforcing it and the upsert this script sends would
simply have errored. A row with NO ticket reference is still a plain insert,
so importing the same reference-less list twice gives you everybody twice.
Give every row a reference if you can, even an invented one; the list for the
soiree was loaded with list-001 upwards for exactly that reason.

WHY A SERVICE KEY
-----------------
The guest list is real names and emails, and the app's own key cannot touch
these tables at all -- the sellers reach them through a PIN-protected function.
Loading the list is an admin job, so it needs the admin key, from your shell
and never from the repository.
"""

import csv
import json
import os
import sys
import urllib.error
import urllib.request

PROJECT_URL = 'https://pmkoeojapfedsixyvwto.supabase.co'
EVENT = 'red-hot-holiday-2026'

# the spellings these columns actually arrive under
FIELDS = {
    'full_name': ['name', 'full name', 'fullname', 'attendee', 'attendee name',
                  'guest', 'guest name', 'buyer', 'buyer name', 'customer',
                  'customer name', 'ticket holder'],
    'first':     ['first name', 'firstname', 'first', 'given name'],
    'last':      ['last name', 'lastname', 'last', 'surname', 'family name'],
    'email':     ['email', 'e-mail', 'email address', 'buyer email',
                  'attendee email', 'customer email'],
    'phone':     ['phone', 'phone number', 'mobile', 'cell', 'telephone'],
    'ticket':    ['ticket', 'ticket id', 'ticket ref', 'order', 'order id',
                  'order number', 'order #', 'confirmation', 'reference'],
    'qty':       ['quantity', 'qty', 'tickets', 'number of tickets', 'party size',
                  'guests'],
}


def pick(headers):
    """Map our field names onto whatever this file calls its columns."""
    lower = {h.strip().lower(): h for h in headers if h}
    found = {}
    for field, names in FIELDS.items():
        for n in names:
            if n in lower:
                found[field] = lower[n]
                break
    return found


def rows_from(path):
    with open(path, newline='', encoding='utf-8-sig') as f:
        sample = f.read(4096)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=',;\t')
        except csv.Error:
            dialect = csv.excel
        reader = csv.DictReader(f, dialect=dialect)
        cols = pick(reader.fieldnames or [])
        if 'full_name' not in cols and not ('first' in cols and 'last' in cols):
            sys.exit('\nCould not find a name column.\nSaw: %s\n'
                     % ', '.join(reader.fieldnames or []))
        out = []
        for r in reader:
            get = lambda k: (r.get(cols[k]) or '').strip() if k in cols else ''
            name = get('full_name')
            if not name:
                name = ' '.join(x for x in [get('first'), get('last')] if x).strip()
            if not name:
                continue
            qty = get('qty')
            try:
                qty = max(1, int(float(qty))) if qty else 1
            except ValueError:
                qty = 1
            out.append({
                'event': EVENT,
                'full_name': name,
                'email': get('email') or None,
                'phone': get('phone') or None,
                'ticket_ref': get('ticket') or None,
                'party_size': qty,
            })
        return out, cols


def send(rows, key):
    """Upsert on (event, ticket_ref) where there is one; plain insert otherwise."""
    with_ref = [r for r in rows if r['ticket_ref']]
    without = [r for r in rows if not r['ticket_ref']]
    done = 0
    for batch, params, label in (
        (with_ref, '?on_conflict=event,ticket_ref', 'with a ticket reference'),
        (without, '', 'without one'),
    ):
        for i in range(0, len(batch), 200):
            chunk = batch[i:i + 200]
            req = urllib.request.Request(
                PROJECT_URL + '/rest/v1/guests' + params,
                data=json.dumps(chunk).encode('utf-8'),
                headers={
                    'apikey': key,
                    'Authorization': 'Bearer ' + key,
                    'Content-Type': 'application/json',
                    'Prefer': 'resolution=merge-duplicates,return=minimal',
                },
                method='POST')
            try:
                urllib.request.urlopen(req, timeout=60).read()
            except urllib.error.HTTPError as e:
                sys.exit('\nUpload failed (%s, %s): HTTP %s\n%s\n'
                         % (label, len(chunk), e.code,
                            e.read().decode('utf-8', 'replace')[:400]))
            done += len(chunk)
    return done


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    dry = '--dry-run' in sys.argv
    if not args:
        sys.exit(__doc__ + '\nGive me a CSV file.\n')

    rows, cols = rows_from(args[0])
    print('')
    print('  Read %d guests from %s' % (len(rows), os.path.basename(args[0])))
    print('  Columns used: %s' % ', '.join('%s -> %s' % (k, v) for k, v in sorted(cols.items())))
    heads = sum(r['party_size'] for r in rows)
    print('  Heads expected: %d' % heads)
    with_email = len([r for r in rows if r['email']])
    print('  With an email: %d of %d' % (with_email, len(rows)))
    no_ref = len([r for r in rows if not r['ticket_ref']])
    if no_ref:
        print('  Without a ticket reference: %d (re-importing would duplicate these)' % no_ref)
    print('')
    for r in rows[:5]:
        print('      %-28s %-26s party %d' % (r['full_name'], r['email'] or '', r['party_size']))
    if len(rows) > 5:
        print('      ... and %d more' % (len(rows) - 5))
    print('')

    if dry:
        print('  --dry-run: nothing was written.\n')
        return

    key = os.environ.get('SUPABASE_SERVICE_KEY', '').strip()
    if not key:
        sys.exit('SUPABASE_SERVICE_KEY is not set.\n')
    n = send(rows, key)
    print('  Loaded %d guests. The GUESTS tab can find them now.\n' % n)


if __name__ == '__main__':
    main()
