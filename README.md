# Obsidian Custom Tags

A powerful plugin for Obsidian that allows you to create custom formatting tags with personalized CSS styling. Transform your notes with custom tags like `{highlight}text{/highlight}` that work in both Live Preview and Reading View.

## Features

### 🎨 Custom Tag Creation
- Create unlimited custom tags with `{tagname}text{/tagname}` syntax
- Each tag gets its own CSS class for complete styling control
- Works seamlessly in both Live Preview and Reading View modes

### ⚡ Real-time Testing
- Built-in Test Area with live markdown rendering
- Theme toggle (Light/Dark) for testing both themes
- Auto-save test text for each tag
- Instant CSS preview without leaving the settings

### 🎯 User-Friendly Interface
- Modal-based tag editing with validation
- Auto-generated CSS class names
- Syntax highlighting and error checking
- Dangerous actions clearly separated with confirmations

### 🛡️ Safety Features
- Custom confirmation modals for destructive actions
- Reset to defaults functionality
- Comprehensive validation system
- Auto-cleanup of orphaned CSS styles

## Installation

### Manual Installation
1. Download the latest release from GitHub
2. Extract to your `.obsidian/plugins/` folder
3. Enable the plugin in Obsidian settings

## Usage

Simply type your custom tags in any note:

```markdown
This is {highlight}highlighted text{/highlight} in your note.
```

## Development

```bash
npm install
npm run build
```

## License

MIT License

---

Made with ❤️ for the Obsidian community
