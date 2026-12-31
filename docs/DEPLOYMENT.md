# Deploying to Vercel (Hobby) with a Neon database

This guide covers Vercel. To use Render instead, see [DEPLOYMENT-RENDER.md](DEPLOYMENT-RENDER.md). The Neon database steps below apply to both.

Both services have a free plan. You need three accounts: GitHub (already done), Neon and Vercel.

Repository: https://github.com/nitiniiti/Kids-Quiz

## Before you start

- Vercel Hobby is for personal, non-commercial use. If the app ever earns money, move to a paid plan.
- This app has no parental-consent flow yet (see [PRIVACY-AND-SECURITY.md](PRIVACY-AND-SECURITY.md)). Share the link only with people you know.
- The GitHub repository is public. Never commit `.env.local` or any password. It is already git-ignored.

## 1. Create the database on Neon

1. Sign up at https://neon.com (no card needed) and create a project named `wonderlearn`.
2. Choose the region closest to your users. For India, pick Singapore or Mumbai if offered. Remember the region, because Vercel should run in the same area.
3. Open **Connect** in the project dashboard. Copy two connection strings:
   - **Pooled** (the host name contains `-pooler`): the app uses this one.
   - **Direct** (no `-pooler`): used once to create the tables.
4. Both end with `?sslmode=require`. Keep that part.

## 2. Create the tables and load the questions

Run this on your PC, in the project folder. Use the direct connection string in place of the example:

```powershell
$env:DATABASE_URL = "postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require"
npm run db:setup
```

You should see `Database ready. 600 questions loaded.` and 12 subjects, each with 50 questions (20 Low, 15 Medium, 15 High). The command is safe to repeat. Close the PowerShell window afterwards so the string does not stay in your session.

## 3. Create the project on Vercel

1. Sign up at https://vercel.com. Choose **Continue with GitHub** and sign in with the GitHub account that owns the repository (`nitiniiti`). If you already have a Vercel account under another login, add the `nitiniiti` GitHub account in Vercel under Settings, Authentication.
2. **Add New, Project**, then import `Kids-Quiz`. If it is not listed, choose **Adjust GitHub App Permissions** and allow access to that repository.
3. Framework preset: **Next.js** (detected automatically). Leave the build settings as they are.
4. Open **Environment Variables** and add these for Production, Preview and Development:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | The **pooled** Neon string |
   | `SESSION_SECRET` | A long random string. Create one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

5. Click **Deploy**. The first build takes a couple of minutes.

## 4. Set the function region

In Vercel open Settings, Functions, and set the **Function Region** close to your Neon region (Singapore `sin1` or Mumbai `bom1`). The default is in the USA, which makes every database call slower. Redeploy after changing it (Deployments, the latest one, Redeploy).

## 5. Check that it works

1. Open `https://YOUR-PROJECT.vercel.app/api/health`. You should see `{"ok":true,"subjects":12,"questions":600}`. If you see `"ok":false`, check `DATABASE_URL` and see Troubleshooting below.
2. Open the site, create a profile, and take a quiz.
3. Open the site in Chrome on an Android phone. The **Install** banner appears (the site uses HTTPS, which Android requires). On iPhone use Safari, Share, Add to Home Screen.

## Updating the app later

Every push to the `main` branch deploys automatically.

```powershell
git add -A
git commit -m "Describe the change"
git push
```

- **New or edited questions:** push the change, then run `npm run db:setup` again with the Neon direct string, as in step 2.
- **New tables or columns:** `db/schema.sql` is applied by `db:setup`, so do the same.
- **New photos:** run `npm run images`, review each photo by eye, commit the files under `public/images` and `content/images.lock.json`, push, then run `db:setup`.

## Free-plan behaviour to expect

- **Neon sleeps** after about five minutes idle. The first request after a quiet period takes a few extra seconds while the database wakes up. The app waits up to 15 seconds for it.
- **Photos are cached for a week** on phones. If you replace a photo, give the new file a new name.
- **Vercel can pause a Hobby account** that goes over its usage limits, and it stays paused for a while. Check the Usage tab if the site stops responding. A small family or classroom group will not come close.
- **Free limits change.** Check the pricing pages for [Neon](https://neon.com/docs/introduction/usage-metrics) and [Vercel](https://vercel.com/docs/plans/hobby) now and then.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `/api/health` shows `"ok":false` | `DATABASE_URL` is missing or wrong. Fix it in Vercel Settings, Environment Variables, then redeploy. Environment changes only apply to new deployments. |
| Health is `ok` but `questions` is 0 | `db:setup` was not run against this Neon database. Run step 2. |
| Build fails with `SESSION_SECRET` | Add the variable and redeploy. It must be at least 16 characters. |
| Pages work but sign-in fails after a redeploy | You changed `SESSION_SECRET`. Everyone is signed out. They can sign in again. |
| Slow on every request | The function region is far from the database. Fix step 4. |
| `too many connections` errors | Make sure `DATABASE_URL` is the **pooled** string (host contains `-pooler`). |
| Install banner does not appear | Use Chrome on Android over the https address, and not an in-app browser. |

## Rolling back

In Vercel open Deployments, pick an earlier deployment, and choose **Promote to Production**. The database is not rolled back.
