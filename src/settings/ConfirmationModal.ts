import { App, Modal } from 'obsidian';

export interface ConfirmationOptions {
	title: string;
	message: string;
	confirmText: string;
	cancelText?: string;
	isDangerous?: boolean;
	details?: string[];
}

export class ConfirmationModal extends Modal {
	private options: ConfirmationOptions;
	private onConfirm: () => void;
	private onCancel?: () => void;

	constructor(
		app: App, 
		options: ConfirmationOptions, 
		onConfirm: () => void, 
		onCancel?: () => void
	) {
		super(app);
		this.options = options;
		this.onConfirm = onConfirm;
		this.onCancel = onCancel;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('confirmation-modal');

		// Title
		const title = contentEl.createEl('h2', { 
			text: this.options.title,
			cls: this.options.isDangerous ? 'confirmation-title-danger' : 'confirmation-title'
		});

		// Icon
		if (this.options.isDangerous) {
			const iconContainer = contentEl.createDiv('confirmation-icon-container');
			iconContainer.createEl('div', { 
				text: '⚠️',
				cls: 'confirmation-icon-danger'
			});
		}

		// Message
		const message = contentEl.createEl('p', { 
			text: this.options.message,
			cls: 'confirmation-message'
		});

		// Details list if provided
		if (this.options.details && this.options.details.length > 0) {
			const detailsList = contentEl.createEl('ul', { cls: 'confirmation-details' });
			this.options.details.forEach(detail => {
				detailsList.createEl('li', { text: detail });
			});
		}

		// Warning notice for dangerous actions
		if (this.options.isDangerous) {
			const warningNotice = contentEl.createDiv('confirmation-warning-notice');
			warningNotice.createEl('strong', { text: 'This action cannot be undone!' });
		}

		// Button container
		const buttonContainer = contentEl.createDiv('confirmation-button-container');

		// Cancel button
		const cancelButton = buttonContainer.createEl('button', { 
			text: this.options.cancelText || 'Cancel',
			cls: 'confirmation-button-cancel'
		});
		cancelButton.onclick = () => {
			if (this.onCancel) this.onCancel();
			this.close();
		};

		// Confirm button
		const confirmButton = buttonContainer.createEl('button', { 
			text: this.options.confirmText,
			cls: this.options.isDangerous ? 'confirmation-button-danger' : 'confirmation-button-confirm'
		});
		confirmButton.onclick = () => {
			this.onConfirm();
			this.close();
		};

		// Focus confirm button for keyboard accessibility
		confirmButton.focus();

		// ESC key handling
		this.scope.register([], 'Escape', () => {
			if (this.onCancel) this.onCancel();
			this.close();
		});

		// Enter key handling (only for non-dangerous actions)
		if (!this.options.isDangerous) {
			this.scope.register([], 'Enter', () => {
				this.onConfirm();
				this.close();
			});
		}
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}