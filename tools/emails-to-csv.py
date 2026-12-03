#!/usr/bin/env python3
"""Turn a Firebase Realtime Database export of the `users` node into a CSV.

Usage:  python3 emails-to-csv.py users.json > list.csv           (opted-in only)
        python3 emails-to-csv.py users.json --all > everyone.csv (all accounts)

Get users.json: Firebase console -> Realtime Database -> hover the `users` node
-> three dots -> Export JSON.
"""
import csv, json, sys, datetime

data = json.load(open(sys.argv[1]))
data = data.get('users', data)  # works whether you exported `users` or the root
everyone = '--all' in sys.argv
w = csv.writer(sys.stdout)
w.writerow(['email', 'marketing_opt_in', 'consent_date', 'signed_up'])
fmt = lambda ms: datetime.datetime.fromtimestamp(ms / 1000).strftime('%Y-%m-%d') if ms else ''
for u in data.values():
    if not isinstance(u, dict) or not u.get('email'):
        continue
    if u.get('marketingOptIn') or everyone:
        w.writerow([u['email'], 'yes' if u.get('marketingOptIn') else 'no', fmt(u.get('consentAt')), fmt(u.get('createdAt'))])
