# Letting a session reach her website and Instagram

Every session so far has been DNS-blocked from `mayjaskin.com`, so nobody has
compared her live site against this app. This is how to fix that.

It cannot be done to a session that is already running. A cloud environment has
to exist with the hosts allowed, and a **new** session started on it.

## 1. Make the environment

Open the cloud environment menu in the session's title bar and create one.
Name it after the repository, e.g. `mayjamatch`.

- **Repository:** `zuleemamalya/mayjamatch`
- **Network access:** Limited
- **Allow package managers:** leave ticked
- **Allowed domains:** add these four, exactly. Exact hostnames only — wildcards
  like `*.mayjaskin.com` are rejected.

```
mayjaskin.com
www.mayjaskin.com
instagram.com
www.instagram.com
```

Both spellings of her domain are listed because the site may redirect between
them, and a redirect to a host that is not on the list fails like any other.

Steps, if the menu looks different to the above:
https://code.claude.com/docs/en/cloud-environments#network-access

## 2. Start a new session on it

Select that environment **and** the `zuleemamalya/mayjamatch` repository. The
conversation that built this app does not carry over, which is what the next
step is for.

## 3. Paste this in as the first message

> Read `docs/STATUS.md` first — it is the current state of this project and it
> is accurate as of 17 December.
>
> Then fetch `https://www.mayjaskin.com` and tell me:
>
> 1. Does the shop list any price that contradicts `app/js/data.js`? Triple
>    Thickk is the one to check: it is $30 in the app since Madonna's email of
>    17 December and may still read $35 on her site. Lux Splash should be $30
>    small and $50 large.
> 2. Does the site mention the 19 December event, and does it say anything
>    about it the app does not?
> 3. Is there a mailing-list signup, and what fields does it ask for? That
>    changes how the post-event import in `tools/export-contacts.py` lands.
> 4. Is the 2027 subscription box mentioned publicly anywhere yet?
> 5. Anything else on the site that contradicts the app, or that a guest could
>    point at on Saturday.
>
> Then try `https://www.instagram.com/mayjaskin/`. Expect a login wall rather
> than her posts — report exactly what comes back rather than working around it.

## About Instagram

Allowing the host will probably not be enough. Instagram serves a consent or
login page to anything that is not a signed-in browser, so the fetch is likely
to return that page rather than her posts. That is not the allowlist failing.

Screenshots remain the reliable way to show a session that account.
