# How the archive works

This is a public index. Each original repository keeps its own source code, Git history, competition badges and license. The index does not submit entries or make claims about winnings.

## Automatic discovery

The [refresh workflow](https://github.com/WyxVico/AI-Agent-Bounties/actions/workflows/archive.yml) is scheduled daily at 02:27 UTC (10:27 in China and Malaysia). Scheduled starts can be delayed. Use **Run workflow** on the main branch for an immediate refresh.

- Publish an original public repository under **WyxVico**. Include the GitHub topic `makefun` or set the About website to `https://make.fun/bounty/<slug>`. Using both gives the best coverage.
- The archive ignores private repositories, forks, disabled projects, the profile and this archive. It can list a project before make.fun accepts it.
- The bounty website supplies the badge slug. If the website is missing, the script looks for an official bounty or badge URL in the public README.
- A numbered image in `screenshots/` is ideal. Entries without a screenshot are still listed. Previews and rank badges link to public resources and depend on those services.
- The script groups entries under Games, Data-Tools or Other. Edit [entries.json](entries.json) to override the group, display name, summary or screenshot for a specific repository.

Each refresh writes [catalog.json](catalog.json), the main README and one project page per match. Unchanged runs make no commits. Older individual pages remain in Git history and on disk if a project is later unlisted. No code from discovered repositories is executed.

## Running locally

With Node.js 22 or newer, run `node --test scripts/sync.test.mjs`, then `node scripts/sync.mjs`. The workflow uses GitHub's built-in token. No Muse credentials or personal access tokens are required.

GitHub may disable scheduled workflows in public repositories after 60 days without repository activity. If that happens, open **Actions**, select **Refresh bounty archive**, click **Enable workflow**, then run it once. See [GitHub's schedule documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
