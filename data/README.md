# Site data

## Projects: `projects.json`

Edit these with **Pages CMS**, a form editor that saves straight to this repo:

1. Go to https://app.pagescms.org and sign in with GitHub.
2. Install the Pages CMS GitHub App on the account that owns this repo, when it asks.
3. Open this repo, then **Projects**. Add or edit an entry, then save. Each save is a commit,
   and GitHub Pages republishes the site a minute or so later.

The form is defined in `/.pages.yml`. You can also edit `projects.json` by hand. Each project:

| Field      | Required | What it does |
|------------|----------|--------------|
| `name`     | yes      | Project name. |
| `description` | yes | As long as you like. Blank lines start new paragraphs. The home page shows the first few lines with "Show more"; the projects page shows it all. |
| `area`     | yes      | Any category name, e.g. `AI performance`. Projects with the same area are grouped together, in the order the areas first appear in the list. |
| `status`   |          | `active`, `complete` or `in-progress`. |
| `result`   |          | Short headline on the right, e.g. `p99 −62%`. |
| `featured` |          | `true` also shows it on the home page. |
| `tags`     |          | List of tools, e.g. `["Python", "CUDA"]`. |
| `links`    |          | List of links or documents. Each has a `label` and either a `url` or a `file`: an uploaded PDF in `files/projects/`, e.g. `{ "label": "Paper", "file": "/files/projects/paper.pdf" }`. PDFs open in a viewer on the page (a new tab on phones). |
| `draft`    |          | `true` hides it everywhere. |

## Experience: `experience.json`

Also edited in Pages CMS, under **Experience**. Each entry has a `section` (e.g. Work Experience,
Teaching, Education), `org`, optional `url` and `logo`, `role`, `location`, `start`, `end`
(e.g. Present), a `description` and `bullets` (one point each). For classes, `school` shows under
the name, and `also` adds more linked names to the same entry. Sections appear in the order they first show up;
`draft: true` hides an entry. Logos live in `images/logos/`.

## Paintings: `paintings.js`

One line per piece. The format is described at the top of the file. Every painting needs a
small watermarked copy in `images/paintings/` and, for the full view, a larger one in
`images/paintings/large/`.

## Testing locally

The site reads `projects.json` with `fetch`, so open it through a local server rather than
double-clicking `index.html`. From the repo folder:

    python3 scripts/serve.py            # http://localhost:8787
    python3 scripts/serve.py --phone    # also prints an address your phone can open on the same Wi-Fi

This server turns caching off, so a normal reload always shows your latest changes.
