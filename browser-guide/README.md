# OPTIMUS Tab guide

This optional Chrome and Edge extension works on the tab you select. To get advice on one screenshot instead, use **Screen guide** in [OPTIMUS](https://optimus-chat.vercel.app). It uses browser controls directly and needs no model, cloud key or OPTIMUS server. It reads eligible control labels locally. It does not transmit a page to OPTIMUS.

## Install from the source ZIP

1. [Download the project ZIP](https://github.com/syedayaan110/OPTIMUS/archive/refs/heads/main.zip) and extract the entire archive. Keep the browser-guide folder in a permanent location.
2. Open the extensions manager at chrome://extensions or edge://extensions.
3. Enable Developer mode and select **Load unpacked**. Select the **browser-guide** folder containing manifest.json.
4. Pin **OPTIMUS · Tab guide** in your toolbar. Open a regular website, then the extension. The suggested shortcut is Alt+Shift+O.

## Try a command

- **Highlight Search** locates a control and outlines it for 30 seconds.
- **Type optics into Search then highlight Filters** previews each step separately. Typing requires an empty text or search field. The extension does not press Enter. Websites may autosave or show suggestions while you type.
- **Click Next** previews a matching navigation control. Select the correct match if there are several. Check the visible target and destination before approving.
- **Scroll down** moves part of a page.

Use **Show target** followed by **Approve step**. Edit the command to discard remaining steps. Use Stop or Escape to cancel. A completed click or text entry cannot automatically be undone. Changing pages ends the current selection. Reopen the extension after navigation. Voice dictation is optional and depends on browser permission. Browser speech services may process audio online.

## Boundaries

The only requested permissions are activeTab and scripting. There is no automatic injection, persistent host permission or background service. Commands use a fixed grammar of up to six steps. The guide works with ordinary controls in the main document. Browser settings pages, cross-origin frames, protected pages, custom canvas interfaces and some dynamic websites are unsupported.

Approval expires after 30 seconds. Before a click the extension checks the chosen element, visible name, link destination and whether it is covered. It limits button clicks to common navigation labels and links to the current origin. It refuses sensitive controls and some destructive or payment labels. A site can still assign unexpected behavior to an everyday button. Use it only on trusted sites. Handle passwords, payments, messages and submissions yourself.
