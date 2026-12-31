# Deploying to Render (free) with a Neon database

Render runs the app as an ordinary Node server. The database stays on Neon, which is already set up and loaded (see step 2 of [DEPLOYMENT.md](DEPLOYMENT.md) if you still need to do that).

Repository: https://github.com/nitiniiti/Kids-Quiz (public)

## Before you start

- **Rotate the Neon password** if you have shared the old one anywhere. In Neon open Branches, Roles, and reset the password for `neondb_owner`. Then copy the new **pooled** connection string from Connect.
- Edit that string so it ends in `?sslmode=require` only. Remove `&channel_binding=require`, which the Node database driver does not reliably support.
- The free Render plan puts the server to sleep after about 15 minutes without visitors. The next visit waits roughly a minute while it starts. Neon also wakes in a few seconds. This is fine for family testing and not for a real launch.
- This app has no parental-consent flow yet. Share the link only with people you know.

## Option A: create it from the blueprint (fewest clicks)

1. Sign up at https://render.com (you can use GitHub or an email address). A card may be requested, depending on your account.
2. Choose **New, Blueprint**.
3. For the repository, use **Public Git Repository** and paste `https://github.com/nitiniiti/Kids-Quiz`. (If you connect GitHub instead, sign in with the `nitiniiti` account and allow access to that repository.)
4. Render reads `render.yaml` and shows a service called `wonderlearn`. It asks for one value:
   - `DATABASE_URL`: paste the pooled Neon string.
5. Click **Apply**. The first build takes about 5 to 10 minutes. `SESSION_SECRET` is generated for you.

## Option B: create it by hand

1. **New, Web Service**, then **Public Git Repository**, and paste `https://github.com/nitiniiti/Kids-Quiz`. Branch: `main`.
2. Fill in:

   | Field | Value |
   | --- | --- |
   | Name | `wonderlearn` |
   | Region | Singapore (matches the Neon region) |
   | Runtime | Node |
   | Build Command | `npm install --include=dev && npm run build` |
   | Start Command | `npm run start` |
   | Instance Type | Free |

3. Under **Advanced**, set **Health Check Path** to `/api/health`.
4. Add these environment variables:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | The pooled Neon string, ending `?sslmode=require` |
   | `SESSION_SECRET` | A long random string. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `NODE_VERSION` | `22` |
   | `DB_POOL_MAX` | `5` |

5. Click **Create Web Service**.

## Check that it works

1. When the build log ends with the service live, open `https://wonderlearn.onrender.com/api/health` (your own address is shown at the top of the service page). You should see `{"ok":true,"subjects":12,"questions":600}`.
2. Open the site, create a profile, take a quiz.
3. On an Android phone open it in Chrome. The Install banner appears because Render serves HTTPS. On iPhone use Safari, Share, Add to Home Screen.

## Updating the app

Render redeploys on every push to `main`.

```powershell
git add -A
git commit -m "Describe the change"
git push
```

New or edited questions also need `npm run db:setup` against Neon, as in [DEPLOYMENT.md](DEPLOYMENT.md).

## The sleeping server

On the free plan the first visit after a quiet period is slow. Options:

- Accept it. Open the site a minute before a lesson.
- Use a free uptime checker (for example UptimeRobot) to request `/api/health` every 10 to 14 minutes. That keeps the server awake. Free Render gives about 750 hours a month, which covers one service running all month.
- Move to a paid instance later (a few dollars a month) for always-on service.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Build fails with "Cannot find module typescript" or Tailwind errors | The Build Command must contain `--include=dev`. |
| The deploy waits on the health check, then fails | Check `DATABASE_URL` in the Environment tab. Open the logs and look for `Health check failed`. |
| `/api/health` shows `"ok":false` | The database string is wrong, or the Neon password was rotated. Update `DATABASE_URL` and redeploy. |
| `/api/health` shows 0 questions | `npm run db:setup` was not run against this Neon database. |
| `password authentication failed` | The password in the string is old. Copy the new pooled string from Neon. |
| `channel binding` errors | Remove `&channel_binding=require` from `DATABASE_URL`. |
| Everyone was signed out | `SESSION_SECRET` changed. People can sign in again. |
| Site takes a minute to open | The free server was asleep. See "The sleeping server". |
