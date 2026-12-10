# Radio Conditions

Worldwide ham-radio conditions and the Maidenhead DX path planner for the web and Windows desktop.

The desktop wrapper uses Electron and loads the same bundled web app as the website. Live propagation readings, charts, and web fonts require an internet connection.

## Web page

The app remains a static website. Run `npm run build:web`, then publish the contents of the generated `www` folder to any static web host. You can also open `index.html` directly in a browser.

## Publish with GitHub Pages

The workflow in `.github\workflows\pages.yml` builds the static site and deploys it whenever the default branch is updated. Push the project to a GitHub repository, then set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The first deployment will publish the site at `https://github.com/m7jtvwarren/Radio-Conditions/`.

## Windows desktop app

Install Node.js, then run:

```powershell
npm install
npm run desktop:build
```

The Windows installer is created in `dist`. To run the app from source instead, use `npm run desktop:start`.
