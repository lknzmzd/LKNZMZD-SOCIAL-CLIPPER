# Social Clipper 1.1.0 privacy

The website and extension use independent storage. Website entries stay in local storage on the domain where you created them. Chrome extension entries stay in your Chrome profile. Both may include excerpts, links, private notes, dates, drafts and collection names. Website traffic for static files and downloads goes to the hosting provider. The site has no analytics scripts, account database or content upload API.

## Website buttons

The extension adds a small connection script on the two exact portal domains listed in the manifest. It signals the installed extension version and handles clicks on the website buttons. The site can open extension screens and pass one selected item to a temporary review tab. The extension requires a top-level page and a genuine click, checks the origin and validates the data fields. This channel cannot fetch extension records, account information or Manager credentials. It cannot publish a post or send one to Manager. Web library data stays separate even when the website detects Chrome.

## Chrome permissions

| Permission or site | Purpose |
| --- | --- |
| activeTab | Read the current page when you invoke the toolbar or context menu. |
| scripting | Extract a selection or excerpt and use Manager forms after connection. |
| contextMenus | Capture text, links and pages. |
| storage | Keep local entries, connection preferences and pending review data. |
| lknzmzd-social-clipper.pages.dev and clipper.lknzmzd.com | Support the workspace and connection buttons on these HTTPS origins. |
| Optional social.lknzmzd.com | Use the authenticated Social Manager dashboard. |
| Optional HTTP loopback host | Support a local Manager on 127.0.0.1. Chrome grants host permission across ports. The bridge only accepts 8765 and 8766. |

## Transfers and deletion

The popup extracts a title, cleaned link and an editable selection or short excerpt. Review the content and any remaining URL parameters before sharing. Common tracking and secret parameters are filtered. A page may still contain private information.

The extension opens a temporary tab to check the Manager account name, mode and available features. Sign-in remains on the Manager origin. Clipper uses the existing form token within that tab. It does not collect passwords, API keys or LinkedIn tokens. The final confirmation sends only the selected clip or draft and any chosen planning fields. Private notes stay in the local library. A library export includes private notes. A single-draft export contains only the draft text.

Use the local item menu to delete an entry. Clearing site data removes web entries. Uninstalling removes the extension library. Disconnect in the extension to revoke the optional host permissions, or use Chrome's extension settings. Previously exported files, independent copies and items already sent to Manager have their own retention. Remove those separately.
