# Putting DocMind online

The website runs on Vercel. Everything else runs on one small server: the API, the worker that reads the reports, the database, HTTPS and the backups.

```
visitor ── https ──> Vercel (frontend/)
   └────── https ──> server: Caddy ──> API ──> Postgres <── worker
```

It needs a server with Ubuntu 24.04, 2 processor cores, 8 GB of memory and 50 GB of disk, ARM or x86. Oracle's Always Free Ampere A1 is enough and costs nothing. Any other server works with the same steps from step 4 on.

Plan about an hour, most of it for steps 2 and 3. Do this on a device you trust: you will type in passwords and an OpenAI key.

## 1. Choose the API's address

At [duckdns.org](https://www.duckdns.org), sign in and add a free name, for example `docmind-api`. The API will be at `docmind-api.duckdns.org`. Its IP address is filled in at step 3.

With a domain of your own, use a name in it instead, such as `api.yourname.com`. That looks better, and some company networks block free names like DuckDNS.

## 2. The website, on Vercel

1. At [vercel.com](https://vercel.com), sign in with GitHub, choose **Create New > Project** and press **Import** next to this repository.
2. Press **Edit** next to **Root Directory** and choose `frontend`.
3. Under **Environment Variables**, add `NEXT_PUBLIC_API_URL` with the value `https://docmind-api.duckdns.org` (your address from step 1).
4. Press **Deploy**. Write down the address shown under **Domains**, such as `https://docmind.vercel.app`.

The website now opens and says that the server is not answering. That is right until step 4 is done.

## 3. The server, on Oracle

1. Sign in at [cloud.oracle.com](https://cloud.oracle.com) and open **Cloud Shell** (the `>_` button at the top right): a terminal in the browser. Make a key there and copy the line it prints:
   ```bash
   ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519; cat ~/.ssh/id_ed25519.pub
   ```
2. **Compute > Instances > Create instance**:
   - Image: **Canonical Ubuntu 24.04**.
   - Shape: **Ampere > VM.Standard.A1.Flex** with **2 OCPUs and 8 GB** of memory. 12 GB would be free too, but Oracle may stop a free server that uses too little of what it has (see [Looking after it](#looking-after-it)).
   - Networking: a new virtual cloud network with a new public subnet, and a public IPv4 address.
   - SSH keys: paste the line from Cloud Shell.
   - Boot volume: 100 GB (200 GB is free in total).

   "Out of capacity" means that no free machine is available just now. Try another availability domain, or again later; it can take days.
3. Open the ports for the web: **Networking > Virtual cloud networks >** your network **>** its public subnet **> Default Security List > Add Ingress Rules**. Add two rules, one with destination port `80` and one with `443`; both have source CIDR `0.0.0.0/0` and protocol TCP. Leave **Stateless** off.
4. Copy the server's public IP address into the **current ip** box of your name at DuckDNS.

## 4. DocMind, on the server

In Cloud Shell, set **Network** (at the top) to **Public Network**, connect, and run the setup:

```bash
ssh ubuntu@THE-IP-ADDRESS
git clone https://github.com/Heban-7/DocMind.git
sudo bash DocMind/deploy/setup.sh
```

It asks for the API's address, the website's address and an OpenAI key, makes the other secrets itself, and starts everything. It ends with "DocMind is running" once `https://<your API address>/health/ready` answers. Running it again is safe.

If Cloud Shell cannot use the public network, add a policy under **Identity & Security > Policies** and restart Cloud Shell: `allow group Administrators to use cloud-shell-public-network in tenancy`.

## 5. After the first start

1. Open the website and create **your own account first**. Then put its email in `DOCMIND_ADMIN_EMAILS`, so that this account reads the contact page's messages:
   ```bash
   sudo nano ~/DocMind/deploy/.env
   cd ~/DocMind/deploy && sudo docker compose up -d
   ```
   DocMind does not check who owns an email address, so an address listed there before you have the account could be taken by somebody else.
2. Upload the sample report and ask it something.
3. In the OpenAI account, use prepaid credit without automatic recharge. DocMind stops at $5 a month by itself (`DOCMIND_MONTHLY_BUDGET_USD`); this is the second lock.
4. Add `https://<your API address>/health/ready` to a free uptime monitor such as UptimeRobot. It answers 503 when the database, the worker or the disk fails.

## What protects the server

| | Default | Setting |
|---|---|---|
| Model money per month, everybody together | $5 | `DOCMIND_MONTHLY_BUDGET_USD` |
| Model money per month, one account | $0.25 | `DOCMIND_TENANT_MONTHLY_BUDGET_USD` |
| New accounts from one network | 5 an hour | `DOCMIND_LIMIT_SIGNUPS_PER_HOUR` |
| Wrong passwords for one email from one network | 10 in 15 minutes | `DOCMIND_LIMIT_LOGIN_FAILURES` |
| Questions of one account | 60 an hour | `DOCMIND_LIMIT_QUESTIONS_PER_HOUR` |
| Reports of one account | 20 | `DOCMIND_LIMIT_DOCUMENTS` |
| Pages one account adds | 300 a day | `DOCMIND_LIMIT_PAGES_PER_DAY` |
| Pages in one report | 200 | `DOCMIND_MAX_PAGES` |
| Reports waiting to be read | 20 | `DOCMIND_LIMIT_QUEUE` |
| Free disk space below which uploads stop | 5 GB | `DOCMIND_LIMIT_FREE_DISK_GB` |

Only Caddy can be reached from outside. The database and the API have no public port, and the containers of the API and the worker do not run as root.

## Looking after it

Run these in `~/DocMind/deploy` on the server.

| | |
|---|---|
| Is everything up? | `sudo docker compose ps` |
| What happened? | `sudo docker compose logs --tail 100 api worker` |
| A setting changed in `.env` | `sudo docker compose up -d` |
| Back up now | `sudo docker compose exec backup sh /backup.sh now` |
| Put a backup back | `sudo bash restore.sh 2027-01-31` |
| Update now | `sudo bash update.sh` |

**Updates** come by themselves. A change on `main` is tested and built by GitHub, and the server looks for a new image every 15 minutes. It backs up, switches over, and goes back to the version before if the new one does not come up. This needs the image to be public. If the setup says that no ready-made image could be downloaded, open the package **docmind** under your GitHub profile's **Packages**, then **Package settings > Change visibility > Public**. While it is private, the setup builds the image on the server instead, and `update.sh` prints the commands for an update by hand.

**Backups** are made at 01:30 UTC into `deploy/backups`: the database of the last 7 days and the files of the last 2. A deleted report is therefore gone from the backups after a week. They are on the same disk as DocMind, so they help against a mistake or a bad update, not against losing the server. For that, copy the folder somewhere else from time to time.

**Oracle takes back idle servers**: a free one may be stopped when processor, network and memory all stay under 20% for 7 days ([Oracle's rule](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)). DocMind keeps its models loaded and uses about 2 GB when nobody visits. That is about 25% of 8 GB, but only about 17% of 12 GB, which is why step 3 asks for 8. The uptime monitor tells you, and the server can be started again in Oracle's console.

**A new server**: do steps 3 and 4 there, copy the newest backup and the old `.env` into `deploy/`, and run `restore.sh`.

## How much it uses

Measured on GitHub's ARM and x86 machines with the worker held to 2 cores:

| | |
|---|---|
| Memory when nobody visits, all containers | 1.5 GB, plus the system itself |
| Highest while reading a report | 2.9 GB for the worker, 0.3 GB for everything else |
| A 60-page report with tables | 3 min 30 s |
| 20 scanned pages | 1 min 35 s |
| The image on disk | 4.5 GB |

Oracle's cores have not been measured and may be slower. The worker is stopped and started again if it ever needs more than 5 GB (`DOCMIND_WORKER_MEMORY`), so that one report cannot take the server down.

## Trying the whole setup on your own computer

```bash
docker build -t docmind:test .
DOCMIND_IMAGE=docmind:test python3 deploy/smoke/run.py
```

This starts the same containers, uses them like a visitor would (tables, a scan, the limits, deleting, backup and restore) and removes them again. OpenAI is replaced by a stand-in, so it costs nothing. GitHub runs it on x86 and on ARM for every push.
