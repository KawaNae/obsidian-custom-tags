import { App, PluginSettingTab, Setting } from 'obsidian';
import CustomTagsPlugin from '../../main';
import { CustomTag, generateDefaultCSSRule, DEFAULT_SETTINGS } from './CustomTagsSettings';
import { CustomTagEditModal } from './CustomTagEditModal';
import { ConfirmationModal } from './ConfirmationModal';

export class CustomTagsSettingTab extends PluginSettingTab {
	plugin: CustomTagsPlugin;
	private refreshInterval: NodeJS.Timeout | null = null;

	constructor(app: App, plugin: CustomTagsPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Custom Tags Settings' });

		// Add description
		containerEl.createEl('p', { 
			text: 'Create custom formatting tags with {tagname}text{/tagname} syntax. Click "Edit" to customize each tag\'s CSS styling.' 
		});

		// Display existing tags as a list
		this.plugin.settings.tags.forEach((tag, index) => {
			this.displayTagItem(containerEl, tag, index);
		});

		// Add new tag button
		new Setting(containerEl)
			.setName('Add New Tag')
			.setDesc('Create a new custom formatting tag')
			.addButton(button => {
				button
					.setButtonText('+ Add Tag')
					.setCta()
					.onClick(() => {
						this.addNewTag();
					});
			});

		// Dangerous settings section
		containerEl.createEl('hr', { cls: 'dangerous-settings-separator' });
		
		const dangerousSection = containerEl.createDiv('dangerous-settings-section');
		dangerousSection.createEl('h3', { 
			text: '⚠️ Dangerous Settings',
			cls: 'dangerous-settings-title'
		});
		dangerousSection.createEl('p', { 
			text: 'These actions cannot be undone. Please proceed with caution.',
			cls: 'dangerous-settings-warning'
		});

		// Reset to defaults button
		new Setting(dangerousSection)
			.setName('Reset to Defaults')
			.setDesc('Reset all tags to default settings (double, highlight, important)')
			.addButton(button => {
				button
					.setButtonText('Reset All')
					.setWarning()
					.onClick(() => {
						this.resetToDefaults();
					});
			});

		// Set up periodic refresh to catch any changes
		this.startPeriodicRefresh();
	}

	hide(): void {
		// Clean up when settings tab is hidden
		this.stopPeriodicRefresh();
	}

	private startPeriodicRefresh(): void {
		this.stopPeriodicRefresh();
		
		// Refresh every 2 seconds to catch any changes
		this.refreshInterval = setInterval(() => {
			// Only refresh if the settings tab is currently visible
			if (this.containerEl.isShown()) {
				this.display();
			}
		}, 2000);
	}

	private stopPeriodicRefresh(): void {
		if (this.refreshInterval) {
			clearInterval(this.refreshInterval);
			this.refreshInterval = null;
		}
	}

	private displayTagItem(containerEl: HTMLElement, tag: CustomTag, index: number): void {
		const setting = new Setting(containerEl)
			.setName(tag.name)
			.setDesc(`{${tag.name}}text{/${tag.name}} → .${tag.className} ${tag.enabled ? '(enabled)' : '(disabled)'}`)
			.addToggle(toggle => {
				toggle
					.setValue(tag.enabled)
					.onChange(async (value) => {
						this.plugin.settings.tags[index].enabled = value;
						await this.plugin.saveSettings();
						await this.plugin.updateTagParsers();
						this.display(); // Refresh to update description
					});
			})
			.addButton(button => {
				button
					.setButtonText('Edit')
					.onClick(() => {
						this.openEditModal(tag, index, false);
					});
			})
			.addButton(button => {
				button
					.setButtonText('Delete')
					.setWarning()
					.onClick(() => {
						this.showDeleteConfirmation(tag, index);
					});
			});

		// Style disabled tags differently
		if (!tag.enabled) {
			setting.settingEl.addClass('custom-tag-disabled');
		}
	}

	private openEditModal(tag: CustomTag, index: number, isNewTag: boolean): void {
		const modal = new CustomTagEditModal(
			this.app,
			this.plugin,
			tag,
			index,
			isNewTag,
			async (editedTag: CustomTag, tagIndex: number) => {
				// This callback is called when modal closes
				// Refresh the settings display to show any changes
				console.log('Modal closed, refreshing settings display');
				this.display();
			}
		);
		modal.open();
	}

	private addNewTag(): void {
		// Generate unique tag name
		let newTagName = 'newtag';
		let counter = 1;
		while (this.plugin.settings.tags.some(tag => tag.name === newTagName)) {
			newTagName = `newtag${counter}`;
			counter++;
		}
		
		const newTag: CustomTag = {
			name: newTagName,
			className: `custom-${newTagName}`,
			cssRule: generateDefaultCSSRule(`custom-${newTagName}`),
			enabled: true,
			testText: `This is {${newTagName}}sample text{/${newTagName}} with your custom tag.`
		};
		
		// Open modal for the new tag
		this.openEditModal(newTag, this.plugin.settings.tags.length, true);
	}

	private showDeleteConfirmation(tag: CustomTag, index: number): void {
		const modal = new ConfirmationModal(
			this.app,
			{
				title: 'Delete Custom Tag',
				message: `Are you sure you want to delete the "${tag.name}" tag?`,
				confirmText: 'Delete',
				cancelText: 'Cancel',
				isDangerous: true,
				details: [
					`Tag syntax: {${tag.name}}text{/${tag.name}}`,
					'All existing usage in documents will no longer be formatted',
					'Custom CSS rules will be permanently removed'
				]
			},
			async () => {
				try {
					this.plugin.settings.tags.splice(index, 1);
					await this.plugin.saveSettings();
					await this.plugin.updateTagParsers();
					this.display();
				} catch (error) {
					console.error('Error deleting tag:', error);
				}
			}
		);
		modal.open();
	}

	private resetToDefaults(): void {
		const modal = new ConfirmationModal(
			this.app,
			{
				title: 'Reset to Default Settings',
				message: 'This will completely reset all your custom tags to the default configuration.',
				confirmText: 'Reset All',
				cancelText: 'Cancel',
				isDangerous: true,
				details: [
					'Delete all current custom tags',
					'Restore default tags (double, highlight, important)',
					'Reset all CSS rules and test text',
					'All customizations will be lost permanently'
				]
			},
			async () => {
				try {
					// Deep copy default settings to avoid reference issues
					this.plugin.settings.tags = JSON.parse(JSON.stringify(DEFAULT_SETTINGS.tags));
					
					// Save the reset settings
					await this.plugin.saveSettings();
					await this.plugin.updateTagParsers();
					
					// Refresh the display
					this.display();
					
					console.log('Settings reset to defaults successfully');
				} catch (error) {
					console.error('Error resetting to defaults:', error);
				}
			}
		);
		modal.open();
	}
}