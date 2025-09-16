import { Plugin } from 'obsidian';
import { customTagParserField } from 'src/rendering/CustomTagStateField';
import { customTagViewPlugin } from 'src/rendering/CustomTagViewPlugin';
import { customTagPostProcessor } from 'src/rendering/CustomTagPostProcessor';
import { CustomTagsSettings, DEFAULT_SETTINGS } from 'src/settings/CustomTagsSettings';
import { CustomTagsSettingTab } from 'src/settings/CustomTagsSettingTab';
import { settingsFacet } from 'src/settings/SettingsFacet';
import { Compartment } from "@codemirror/state";

export default class CustomTagsPlugin extends Plugin {
	settings: CustomTagsSettings;
	styleElement: HTMLStyleElement | null = null;
	settingsCompartment: Compartment;

	async onload() {
		console.log('Loading Custom Tags Plugin');

		// Load settings
		await this.loadSettings();

		// Clean up any orphaned styles from previous plugin versions on startup
		await this.cleanupOrphanedStyles();

		// Setup settings compartment for CodeMirror
		this.settingsCompartment = new Compartment();
		
		// Register Editor Extensions for Live Preview
		this.registerEditorExtension(customTagParserField);
		this.registerEditorExtension(customTagViewPlugin);
		this.registerEditorExtension(this.settingsCompartment.of(settingsFacet.of(this.settings)));
		
		// Register Markdown Post Processor for Reading View
		this.registerMarkdownPostProcessor((el, ctx) => { 
			customTagPostProcessor(el, ctx, this.settings); 
		}, -1000);

		// Add settings tab
		this.addSettingTab(new CustomTagsSettingTab(this.app, this));

		// Update CSS styles
		await this.updateCSSStyles();
	}

	onunload() {
		console.log('Unloading Custom Tags Plugin');
		
		// Remove dynamic styles
		if (this.styleElement) {
			this.styleElement.remove();
		}
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		console.log('Settings saved:', this.settings);
	}

	async cleanupOrphanedStyles() {
		console.log('=== CLEANING UP ORPHANED STYLES ===');
		
		const orphanedSelectors = [
			'#double-tag-dynamic-styles',  // Previous version IDs
			'#custom-double-styles',
			'#obsidian-custom-tags-styles',
			'style[data-plugin="custom-tags"]',  // Previous data attributes
			'style[data-plugin="double-tags"]'
		];
		
		let totalRemoved = 0;
		orphanedSelectors.forEach(selector => {
			const orphaned = document.querySelectorAll(selector);
			if (orphaned.length > 0) {
				console.log(`Found ${orphaned.length} orphaned style elements with selector: ${selector}`);
				orphaned.forEach((el, index) => {
					console.log(`Removing orphaned element ${index}:`, el.textContent?.substring(0, 100) + '...');
					el.remove();
					totalRemoved++;
				});
			}
		});
		
		// Remove any style elements containing custom tag rules without proper ID
		const allStyles = document.querySelectorAll('style:not([id])');
		allStyles.forEach((style, index) => {
			if (style.textContent && (
				style.textContent.includes('.custom-double') ||
				style.textContent.includes('.custom-highlight') ||
				style.textContent.includes('.custom-') && style.textContent.includes('text-decoration')
			)) {
				console.log(`Found and removing legacy style element ${index}:`, style.textContent.substring(0, 100) + '...');
				style.remove();
				totalRemoved++;
			}
		});
		
		console.log(`=== CLEANUP COMPLETE: Removed ${totalRemoved} orphaned style elements ===`);
	}

	async updateCSSStyles() {
		console.log('=== updateCSSStyles START ===');
		console.log('Current settings tags:', this.settings.tags.map(t => ({name: t.name, enabled: t.enabled, cssLength: t.cssRule.length})));
		
		// Remove ALL existing dynamic styles (more aggressive cleanup)
		const existingStyles = document.querySelectorAll('#custom-tags-dynamic-styles');
		console.log(`Found ${existingStyles.length} existing style elements with current ID`);
		existingStyles.forEach((el, index) => {
			console.log(`Removing current style element ${index}:`, el.textContent?.substring(0, 100) + '...');
			el.remove();
		});
		
		// Clean up any orphaned styles from previous plugin versions
		const orphanedSelectors = [
			'#double-tag-dynamic-styles',  // Previous version IDs
			'#custom-double-styles',
			'#obsidian-custom-tags-styles',
			'style[data-plugin="custom-tags"]',  // Previous data attributes
			'style[data-plugin="double-tags"]'
		];
		
		orphanedSelectors.forEach(selector => {
			const orphaned = document.querySelectorAll(selector);
			if (orphaned.length > 0) {
				console.log(`Found ${orphaned.length} orphaned style elements with selector: ${selector}`);
				orphaned.forEach((el, index) => {
					console.log(`Removing orphaned element ${index}:`, el.textContent?.substring(0, 100) + '...');
					el.remove();
				});
			}
		});
		
		// Also remove any style elements containing custom-double rules (legacy cleanup)
		const allStyles = document.querySelectorAll('style');
		allStyles.forEach((style, index) => {
			if (style.textContent && style.textContent.includes('.custom-double') && !style.id) {
				console.log(`Found and removing legacy style element ${index} containing .custom-double:`, style.textContent.substring(0, 100) + '...');
				style.remove();
			}
		});
		
		// Clear our reference
		this.styleElement = null;

		// Generate CSS for all enabled tags
		let cssContent = '';
		this.settings.tags.forEach((tag, index) => {
			if (tag.enabled && tag.cssRule.trim()) {
				console.log(`Adding CSS for tag ${index}: ${tag.name} (${tag.cssRule.length} chars)`);
				cssContent += `/* Tag: ${tag.name} */\n${tag.cssRule}\n\n`;
			} else {
				console.log(`Skipping tag ${index}: ${tag.name} (enabled: ${tag.enabled}, hasCSS: ${!!tag.cssRule.trim()})`);
			}
		});
		
		console.log('Total generated CSS length:', cssContent.length);
		console.log('Generated CSS preview:', cssContent.substring(0, 200) + (cssContent.length > 200 ? '...' : ''));
		
		// Create and inject new style element
		this.styleElement = document.createElement('style');
		this.styleElement.id = 'custom-tags-dynamic-styles';
		this.styleElement.textContent = cssContent;
		document.head.appendChild(this.styleElement);
		
		console.log('Style element added to DOM. Total style elements with our ID:', document.querySelectorAll('#custom-tags-dynamic-styles').length);
		console.log('=== updateCSSStyles END ===');
	}

	async updateTagParsers() {
		console.log('Updating tag parsers with settings:', this.settings);
		
		// Update CSS
		await this.updateCSSStyles();
		
		// Update settings in all active editor views
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view.getViewType() === 'markdown') {
				const view = leaf.view as any;
				
				// Update live preview (CodeMirror)
				if (view.editor?.cm) {
					const editorView = view.editor.cm;
					console.log('Updating CodeMirror with new settings');
					editorView.dispatch({
						effects: this.settingsCompartment.reconfigure(settingsFacet.of(this.settings))
					});
				}
				
				// Force refresh reading view
				if (view.previewMode && view.previewMode.renderer) {
					console.log('Refreshing reading view');
					view.previewMode.renderer.onResize();
				}
			}
		});
		
		// Force a workspace layout update to refresh all views
		this.app.workspace.requestSaveLayout();
		
		// Force refresh all markdown views with multiple approaches
		setTimeout(() => {
			this.app.workspace.iterateAllLeaves((leaf) => {
				if (leaf.view.getViewType() === 'markdown') {
					const view = leaf.view as any;
					
					// Method 1: Trigger a rerender by updating the view state
					if (view.leaf && view.leaf.rebuildView) {
						view.leaf.rebuildView();
					}
					
					// Method 2: Force editor refresh if in live preview
					if (view.editor?.cm) {
						view.editor.cm.requestMeasure();
					}
					
					// Method 3: Force reading view refresh
					if (view.renderer) {
						view.renderer.clear();
						view.renderer.render();
					}
				}
			});
			
			// Method 4: Trigger a global refresh
			this.app.workspace.trigger('layout-change');
		}, 100);
		
		console.log('Tag parsers updated');
	}
}