import { App, Modal, Setting, TextAreaComponent, TextComponent, MarkdownRenderer, Component } from 'obsidian';
import CustomTagsPlugin from '../../main';
import { 
	CustomTag, 
	validateTagName, 
	validateCSSRule,
	generateDefaultCSSRule 
} from './CustomTagsSettings';
import { customTagPostProcessor } from '../rendering/CustomTagPostProcessor';

export class CustomTagEditModal extends Modal {
	plugin: CustomTagsPlugin;
	tag: CustomTag;
	tagIndex: number;
	isNewTag: boolean;
	onSave: (tag: CustomTag, tagIndex: number) => void;
	
	private tagNameInput: TextComponent;
	private cssRuleInput: HTMLTextAreaElement;
	private validationErrors: HTMLElement;
	private testTextSaveTimeout: NodeJS.Timeout | null = null;

	constructor(
		app: App, 
		plugin: CustomTagsPlugin, 
		tag: CustomTag, 
		tagIndex: number, 
		isNewTag: boolean,
		onSave: (tag: CustomTag, tagIndex: number) => void
	) {
		super(app);
		this.plugin = plugin;
		this.tag = { ...tag }; // Create a copy to avoid modifying original until save
		this.tagIndex = tagIndex;
		this.isNewTag = isNewTag;
		this.onSave = onSave;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		// Modal title
		contentEl.createEl('h2', { 
			text: this.isNewTag ? 'Add New Custom Tag' : `Edit Tag: ${this.tag.name}` 
		});

		// Validation errors container
		this.validationErrors = contentEl.createDiv('validation-container');

		// Tag name setting
		new Setting(contentEl)
			.setName('Tag Name')
			.setDesc('The name used in {tagname} syntax (letters, numbers, hyphens, underscores)')
			.addText(text => {
				this.tagNameInput = text;
				text
					.setPlaceholder('e.g., highlight, important, warning')
					.setValue(this.tag.name)
					.onChange((value) => {
						this.tag.name = value;
						this.tag.className = value ? `custom-${value}` : 'custom-';
						this.validateAndUpdate();
					});
			});

		// CSS Rule setting with custom layout
		const cssRuleContainer = contentEl.createDiv('css-rule-section');
		
		// Add separator line
		cssRuleContainer.createEl('div', { cls: 'css-rule-separator' });
		
		// CSS Rule header (using same style as Setting items)
		const cssRuleHeader = cssRuleContainer.createEl('div', { 
			text: 'CSS Rule',
			cls: 'setting-item-name'
		});
		
		const cssRuleDesc = cssRuleContainer.createEl('div', { 
			cls: 'setting-item-description css-rule-description'
		});
		cssRuleDesc.innerHTML = `Complete CSS rule including selectors and hover effects.<br>Use class: <code>.${this.tag.className}</code>`;
		
		// CSS Rule textarea (full width)
		this.cssRuleInput = cssRuleContainer.createEl('textarea', {
			cls: 'css-rule-textarea'
		});
		this.cssRuleInput.placeholder = generateDefaultCSSRule(this.tag.className);
		this.cssRuleInput.value = this.tag.cssRule;
		this.cssRuleInput.rows = 8;
		this.cssRuleInput.style.fontFamily = 'monospace';
		this.cssRuleInput.style.fontSize = '12px';
		this.cssRuleInput.style.width = '100%';
		this.cssRuleInput.style.resize = 'vertical';
		this.cssRuleInput.style.marginTop = '0.5rem';
		
		// Update CSS rule on input (for validation only)
		this.cssRuleInput.addEventListener('input', () => {
			this.tag.cssRule = this.cssRuleInput.value;
			// Only validate, don't update test area automatically
			this.validateAndUpdate();
		});

		// Save and Apply button for CSS Rule
		const saveApplyContainer = cssRuleContainer.createDiv('save-apply-container');
		const saveApplyButton = saveApplyContainer.createEl('button', {
			text: 'Save and Apply',
			cls: 'mod-cta save-apply-button'
		});
		saveApplyButton.onclick = async () => {
			if (this.validateTag()) {
				this.tag.cssRule = this.cssRuleInput.value;
				await this.saveAndApply();
			}
		};

		// Test Area section
		const testSeparator = contentEl.createEl('div', { cls: 'css-rule-separator' });
		
		const testAreaHeader = contentEl.createEl('div', { 
			text: 'Test Area',
			cls: 'setting-item-name'
		});
		
		const testAreaDesc = contentEl.createEl('div', { 
			cls: 'setting-item-description'
		});
		testAreaDesc.innerHTML = `Type markdown with your custom tag to see how it renders`;
		
		// Test input area
		const testInputContainer = contentEl.createDiv('test-input-container');
		const testInputLabel = testInputContainer.createEl('div', { 
			text: 'Markdown Input (auto-saved):',
			cls: 'test-label'
		});
		
		const testInput = testInputContainer.createEl('textarea', {
			cls: 'test-input-textarea'
		});
		testInput.placeholder = `Try: This is {${this.tag.name}}highlighted text{/${this.tag.name}} in a sentence.`;
		testInput.value = this.tag.testText || `This is {${this.tag.name}}sample text{/${this.tag.name}} with your custom tag.`;
		testInput.rows = 2;
		
		// Save test text when user types (with debounced real-time persistence)
		testInput.addEventListener('input', () => {
			this.tag.testText = testInput.value;
			
			// Clear existing timeout
			if (this.testTextSaveTimeout) {
				clearTimeout(this.testTextSaveTimeout);
			}
			
			// Save to settings after 500ms delay (existing tags only)
			if (!this.isNewTag) {
				this.testTextSaveTimeout = setTimeout(async () => {
					this.plugin.settings.tags[this.tagIndex] = this.tag;
					await this.plugin.saveSettings();
					console.log('Test text auto-saved for tag:', this.tag.name);
				}, 500);
			}
		});
		
		// Test output area
		const testOutputContainer = contentEl.createDiv('test-output-container');
		
		// Output header with theme toggle
		const outputHeader = testOutputContainer.createDiv('test-output-header');
		outputHeader.createEl('div', { 
			text: 'Rendered Output:',
			cls: 'test-label'
		});
		
		// Theme toggle button
		const themeToggle = outputHeader.createEl('button', {
			text: '',
			cls: 'theme-toggle-button'
		});
		
		let isDarkTheme = document.body.classList.contains('theme-dark');
		themeToggle.textContent = isDarkTheme ? '🌙 Dark' : '☀️ Light';
		
		const testOutput = testOutputContainer.createEl('div', {
			cls: 'test-output-area'
		});
		
		// Apply current theme to test output
		if (isDarkTheme) {
			testOutput.addClass('theme-dark');
		} else {
			testOutput.addClass('theme-light');
		}
		
		// Theme toggle functionality
		themeToggle.onclick = () => {
			isDarkTheme = !isDarkTheme;
			
			if (isDarkTheme) {
				testOutput.removeClass('theme-light');
				testOutput.addClass('theme-dark');
				themeToggle.textContent = '🌙 Dark';
			} else {
				testOutput.removeClass('theme-dark');
				testOutput.addClass('theme-light');
				themeToggle.textContent = '☀️ Light';
			}
			
			// Re-render test output with new theme
			const testInput = this.contentEl.querySelector('.test-input-textarea') as HTMLTextAreaElement;
			if (testInput) {
				this.updateTestOutput(testInput.value, testOutput);
			}
		};
		
		// Update test output when input changes
		const updateTestOutput = () => {
			this.updateTestOutput(testInput.value, testOutput);
		};
		
		testInput.addEventListener('input', updateTestOutput);
		
		// Initial test output
		updateTestOutput();

		// Enable/Disable toggle
		new Setting(contentEl)
			.setName('Enable Tag')
			.setDesc('Whether this tag should be active')
			.addToggle(toggle => {
				toggle
					.setValue(this.tag.enabled)
					.onChange((value) => {
						this.tag.enabled = value;
					});
			});

		// No bottom buttons - only the Save and Apply button under CSS Rule section

		// Initial validation
		this.validateAndUpdate();
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
		
		// Notify the settings tab to refresh when modal closes
		this.onSave(this.tag, this.tagIndex);
	}

	private validateAndUpdate() {
		// Update CSS rule description with dynamic class name
		const cssRuleDesc = this.contentEl.querySelector('.css-rule-description');
		if (cssRuleDesc) {
			cssRuleDesc.innerHTML = `Complete CSS rule including selectors and hover effects.<br>Use class: <code>.${this.tag.className}</code>`;
		}

		// Update CSS rule placeholder
		if (this.cssRuleInput) {
			this.cssRuleInput.placeholder = generateDefaultCSSRule(this.tag.className);
		}

		// Update test input placeholder only (no automatic test output update)
		const testInput = this.contentEl.querySelector('.test-input-textarea') as HTMLTextAreaElement;
		if (testInput) {
			testInput.placeholder = `Try: This is {${this.tag.name}}highlighted text{/${this.tag.name}} in a sentence.`;
		}

		this.validateTag();
	}

	private updateTestAreaOnly() {
		// Only update the test output without affecting other elements
		const testInput = this.contentEl.querySelector('.test-input-textarea') as HTMLTextAreaElement;
		const testOutput = this.contentEl.querySelector('.test-output-area') as HTMLElement;
		if (testInput && testOutput) {
			this.updateTestOutput(testInput.value, testOutput);
		}
	}

	private async saveAndApply() {
		try {
			// Ensure test text is up to date
			const testInput = this.contentEl.querySelector('.test-input-textarea') as HTMLTextAreaElement;
			if (testInput) {
				this.tag.testText = testInput.value;
			}
			
			// Save the tag to settings (either add new or update existing)
			if (this.isNewTag) {
				this.plugin.settings.tags.push(this.tag);
			} else {
				this.plugin.settings.tags[this.tagIndex] = this.tag;
			}
			
			// Save settings and update parsers
			await this.plugin.saveSettings();
			await this.plugin.updateTagParsers();
			
			// Show success feedback
			this.showSuccessMessage();
			
			// If it was a new tag, it's no longer new
			if (this.isNewTag) {
				this.isNewTag = false;
				this.tagIndex = this.plugin.settings.tags.length - 1;
				
				// Update modal title
				const modalTitle = this.contentEl.querySelector('h2');
				if (modalTitle) {
					modalTitle.textContent = `Edit Tag: ${this.tag.name}`;
				}
			}
			
		} catch (error) {
			console.error('Error saving tag:', error);
			this.showErrorMessage('Failed to save tag. Please try again.');
		}
	}

	private showSuccessMessage() {
		// Show temporary success message
		const saveButton = this.contentEl.querySelector('.save-apply-button') as HTMLButtonElement;
		const originalText = saveButton.textContent;
		saveButton.textContent = '✓ Saved!';
		saveButton.classList.add('mod-success');
		
		setTimeout(() => {
			saveButton.textContent = originalText;
			saveButton.classList.remove('mod-success');
		}, 2000);
	}

	private showErrorMessage(message: string) {
		const errorDiv = this.validationErrors.createDiv('validation-error');
		errorDiv.textContent = `❌ ${message}`;
		
		setTimeout(() => {
			errorDiv.remove();
		}, 5000);
	}

	private validateTag(): boolean {
		this.validationErrors.empty();
		
		const existingTags = this.plugin.settings.tags.filter((_, index) => index !== this.tagIndex);
		
		const nameValidation = validateTagName(this.tag.name, existingTags);
		const cssValidation = validateCSSRule(this.tag.cssRule, this.tag.className);

		let hasErrors = false;

		// Show name validation errors
		if (!nameValidation.isValid) {
			nameValidation.errors.forEach(error => {
				const errorEl = this.validationErrors.createDiv('validation-error');
				errorEl.textContent = `❌ Tag Name: ${error}`;
				hasErrors = true;
			});
		}

		// Show CSS validation errors
		if (!cssValidation.isValid) {
			cssValidation.errors.forEach(error => {
				const errorEl = this.validationErrors.createDiv('validation-error');
				errorEl.textContent = `❌ CSS Rule: ${error}`;
				hasErrors = true;
			});
		}

		// Show warnings
		nameValidation.warnings.forEach(warning => {
			const warningEl = this.validationErrors.createDiv('validation-warning');
			warningEl.textContent = `⚠️ ${warning}`;
		});

		cssValidation.warnings.forEach(warning => {
			const warningEl = this.validationErrors.createDiv('validation-warning');
			warningEl.textContent = `⚠️ ${warning}`;
		});

		return !hasErrors;
	}

	private async updateTestOutput(markdown: string, outputElement: HTMLElement) {
		outputElement.empty();
		
		if (!this.tag.name || !this.tag.cssRule.trim()) {
			outputElement.createSpan({ text: 'Add tag name and CSS rule to see preview' });
			return;
		}

		try {
			// Create temporary style element
			const tempStyle = document.createElement('style');
			tempStyle.id = 'temp-preview-style';
			tempStyle.textContent = this.tag.cssRule;
			document.head.appendChild(tempStyle);

			// Create temporary settings with just this tag for testing
			const tempSettings = {
				tags: [this.tag],
				version: "1.0.0"
			};

			// Render markdown using Obsidian's MarkdownRenderer
			const tempDiv = outputElement.createDiv();
			await MarkdownRenderer.renderMarkdown(markdown, tempDiv, '', new Component());
			
			// Process the rendered markdown with our custom tag processor
			const mockContext = {
				sourcePath: '',
				docId: '',
				frontmatter: {},
				addChild: (): void => {},
				getSectionInfo: (): any => null
			};
			customTagPostProcessor(tempDiv, mockContext, tempSettings);

			// Clean up temp style after rendering
			setTimeout(() => {
				const existingTempStyle = document.getElementById('temp-preview-style');
				if (existingTempStyle) {
					existingTempStyle.remove();
				}
			}, 100);

		} catch (error) {
			console.error('Error rendering test output:', error);
			outputElement.createSpan({ 
				text: 'Error rendering markdown. Check your CSS syntax.',
				cls: 'mod-warning'
			});
		}
	}
}