# SimpleLogin Forward - Thunderbird Extension

A Thunderbird extension that automatically replaces email recipients with SimpleLogin reverse aliases when sending from a SimpleLogin alias.

## Features

- **Alias Selector**: Click the extension icon in the compose window to select a SimpleLogin alias as the sender.

- **Automatic Reverse Alias Replacement**: When you send an email using a SimpleLogin alias as the sender, the extension automatically replaces all recipients (To, CC, BCC) with their corresponding reverse aliases.

- **Search Aliases**: Quickly search through your SimpleLogin aliases to find the right one.

- **Seamless Integration**: Works transparently in the background - just compose and send emails as usual.

- **Custom Domain Support**: Works with both official SimpleLogin service and self-hosted instances.

- **Contact Management**: Automatically creates new contacts in SimpleLogin when needed.

## How It Works

1. You configure your SimpleLogin API key in the extension settings
2. When composing an email, click the SimpleLogin Forward icon in the compose window toolbar
3. Select a SimpleLogin alias from the popup - this sets it as the **Reply-To** address
4. The **From** address remains your real email (for SMTP authentication)
5. When you click send, the extension:
   - Detects the SimpleLogin alias in Reply-To
   - For each recipient, gets or creates a reverse alias via SimpleLogin API
   - Replaces the recipient email with the reverse alias
   - The email is sent from your real address but to reverse aliases
6. Recipients see your SimpleLogin alias and can reply normally
7. Replies go through SimpleLogin reverse aliases and forward to your real mailbox

## Installation

### Quick Install

Download the latest `simple-login-forward-thunderbird.xpi` from the [Releases](https://github.com/gemone/simple-login-forward-thunderbird/releases) page and install it in Thunderbird.

### Build from Source

1. Clone this repository:
   ```bash
   git clone https://github.com/gemone/simple-login-forward-thunderbird.git
   cd simple-login-forward-thunderbird
   ```

2. Build the XPI package:
   ```bash
   # Linux/macOS
   ./build.sh

   # Windows
   build.bat
   ```

3. Install the generated `simple-login-forward-thunderbird.xpi` in Thunderbird.

### Development Mode

For testing without rebuilding:
1. Go to Tools > Developer Tools > Debug Add-ons
2. Click "Load Temporary Add-on..."
3. Select the `manifest.json` file

**Note**: Temporary add-ons are removed when Thunderbird closes.

## Configuration

1. Click the SimpleLogin Forward icon in the toolbar (or go to Tools > Add-ons and click Preferences)
2. Enter your SimpleLogin API Key
   - Get your API key from https://app.simplelogin.io/dashboard/api_key
3. Optionally change the API URL if you use a self-hosted instance
4. Optionally enter your custom domain for reverse alias detection
5. Optionally set a default Mailbox ID for new contacts
6. Click "Test Connection" to verify your settings
7. Click "Save Settings"

## Getting Your SimpleLogin API Key

1. Log in to https://app.simplelogin.io
2. Go to https://app.simplelogin.io/dashboard/api_key
3. Click "Create API Key"
4. Copy the generated key and paste it into the extension settings

## SimpleLogin API Endpoints Used

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/v2/aliases` | GET | Fetch list of aliases |
| `/api/v5/alias/options` | GET | Get available suffixes |
| `/api/v3/alias/custom/new` | POST | Create a new custom alias |
| `/api/aliases/:id/contacts` | GET | Get contacts for an alias |
| `/api/aliases/:id/contacts` | POST | Create a new contact (get reverse alias) |

## Requirements

- Thunderbird 128 or later (Manifest V3 support)

## Development

The extension is built with vanilla JavaScript and uses Thunderbird's WebExtension APIs:

- `browser.compose` - For compose window integration
- `browser.storage` - For saving settings
- `fetch` - For SimpleLogin API calls

## File Structure

```
simple-login-forward-thunderbird/
├── manifest.json          # Extension manifest
├── background.js          # Main logic (onBeforeSend listener)
├── api/
│   └── simplelogin.js     # SimpleLogin API wrapper
├── composePopup/          # Compose window alias selector
│   ├── composePopup.html  # Popup UI
│   ├── composePopup.css   # Popup styling
│   └── composePopup.js    # Popup logic
├── options/               # Settings page
│   ├── options.html
│   ├── options.css
│   └── options.js
├── icons/                 # Extension icons
│   └── icon.svg           # Source SVG
├── build.sh               # Linux/macOS build script
├── build.bat              # Windows build script
└── README.md
```

## Troubleshooting

**Q: Alias selector doesn't show my aliases**
- Check that your API key is configured correctly
- Click "Test Connection" in settings to verify
- Try clicking "Clear Cache" in settings if you recently created new aliases

**Q: Clicking the extension icon doesn't open a popup**
- Make sure you're in a compose window (write a new email or reply)
- The popup only appears in compose windows, not in the main Thunderbird window

**Q: Recipients are not being replaced with reverse aliases**
- Check that the extension is enabled in settings
- Verify you selected a SimpleLogin alias as the sender
- Check the browser console for errors (Tools > Developer Tools > Error Console)

**Q: Connection test fails**
- Verify your API key is valid
- Check that you can reach https://app.simplelogin.io
- If using a self-hosted instance, verify the API URL is correct

**Q: How do I know if it's working?**
- Open the compose window and click the extension icon - you should see your aliases
- After selecting an alias, the "From" field should show your SimpleLogin alias
- When sending, recipients should be `reply-xxx@...` format in the sent email

## Based On

This extension is inspired by [simple-login-smtp-relay](https://github.com/leoleoasd/simple-login-smtp-relay) by leoleoasd.

## License

MIT License - See LICENSE file for details

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.
