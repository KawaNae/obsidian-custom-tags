export interface CustomTag {
	name: string;           // "double", "highlight"
	className: string;      // "custom-double", "custom-highlight"
	cssRule: string;        // Complete CSS rule including selectors
	enabled: boolean;       // Tag enabled/disabled
	testText?: string;      // Test markdown text for this tag
}

export interface CustomTagsSettings {
	tags: CustomTag[];
	version: string;
}

export const DEFAULT_SETTINGS: CustomTagsSettings = {
	tags: [
		{
			name: "double",
			className: "custom-double",
			cssRule: `.custom-double {
	font-weight: bold;
	color: var(--text-accent);
	text-decoration: underline;
	text-decoration-color: var(--text-accent);
	text-underline-offset: 2px;
}

.custom-double:hover {
	opacity: 0.8;
}`,
			enabled: true,
			testText: "This is {double}sample text{/double} with your custom tag."
		},
		{
			name: "highlight",
			className: "custom-highlight",
			cssRule: `.custom-highlight {
	background: var(--background-modifier-accent);
	color: var(--text-normal);
	padding: 2px 4px;
	border-radius: 3px;
}

.theme-light .custom-highlight {
	background: #ffeb3b;
	color: #333;
}

.theme-dark .custom-highlight {
	background: #ffc107;
	color: #000;
}

.custom-highlight:hover {
	opacity: 0.9;
}`,
			enabled: true,
			testText: "This is {highlight}highlighted text{/highlight} that works in both themes."
		},
		{
			name: "important",
			className: "custom-important",
			cssRule: `.custom-important {
	font-weight: 600;
	color: var(--interactive-accent);
	border-bottom: 2px solid var(--interactive-accent);
	padding-bottom: 1px;
}

.custom-important:hover {
	color: var(--interactive-accent-hover);
	border-color: var(--interactive-accent-hover);
}`,
			enabled: true,
			testText: "This is {important}important information{/important} that stands out."
		}
	],
	version: "1.0.0"
};

// Validation functions
export interface ValidationResult {
	isValid: boolean;
	errors: string[];
	warnings: string[];
}

export function validateTagName(name: string, existingTags: CustomTag[] = []): ValidationResult {
	const errors: string[] = [];
	const warnings: string[] = [];
	
	// Empty check
	if (!name.trim()) {
		errors.push("Tag name cannot be empty");
	}
	
	// Character validation
	if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(name)) {
		errors.push("Tag name must start with letter, contain only letters, numbers, hyphens, underscores");
	}
	
	// Length check
	if (name.length > 20) {
		errors.push("Tag name must be 20 characters or less");
	}
	
	// Reserved words
	const reserved = ['code', 'pre', 'span', 'div', 'p', 'a', 'strong', 'em'];
	if (reserved.includes(name.toLowerCase())) {
		warnings.push("This name conflicts with HTML elements");
	}
	
	// Duplicate check
	if (existingTags.some(tag => tag.name.toLowerCase() === name.toLowerCase())) {
		errors.push("Tag name already exists");
	}
	
	return {
		isValid: errors.length === 0,
		errors,
		warnings
	};
}

export function validateClassName(className: string, existingTags: CustomTag[] = []): ValidationResult {
	const errors: string[] = [];
	const warnings: string[] = [];
	
	// Empty check
	if (!className.trim()) {
		errors.push("Class name cannot be empty");
	}
	
	// CSS identifier validation
	if (!/^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(className)) {
		errors.push("Class name must be valid CSS identifier");
	}
	
	// Prefix recommendation
	if (!className.startsWith('custom-')) {
		warnings.push("Consider using 'custom-' prefix to avoid conflicts");
	}
	
	// Length check
	if (className.length > 50) {
		errors.push("Class name too long (max 50 characters)");
	}
	
	// Duplicate class name check
	if (existingTags.some(tag => tag.className.toLowerCase() === className.toLowerCase())) {
		errors.push("Class name already exists");
	}
	
	return {
		isValid: errors.length === 0,
		errors,
		warnings
	};
}

export function validateTagClassNamePair(tagName: string, className: string): ValidationResult {
	const errors: string[] = [];
	const warnings: string[] = [];
	
	// Recommended naming convention: tag "highlight" -> class "custom-highlight"
	const expectedClassName = `custom-${tagName}`;
	
	if (className !== expectedClassName) {
		warnings.push(`Recommended class name for tag "${tagName}" is "${expectedClassName}"`);
	}
	
	// Check if they are related (at least similar)
	const tagWords = tagName.toLowerCase().split(/[-_]/);
	const classWords = className.toLowerCase().replace(/^custom-/, '').split(/[-_]/);
	
	const hasCommonWord = tagWords.some(word => classWords.includes(word));
	
	if (!hasCommonWord && className !== expectedClassName) {
		warnings.push(`Tag name "${tagName}" and class name "${className}" seem unrelated. Consider using "${expectedClassName}"`);
	}
	
	return {
		isValid: errors.length === 0,
		errors,
		warnings
	};
}

export function validateCSSRule(cssRule: string, className: string): ValidationResult {
	const errors: string[] = [];
	const warnings: string[] = [];
	
	// Empty check
	if (!cssRule.trim()) {
		errors.push("CSS rule cannot be empty");
	}
	
	// Basic syntax check
	const openBraces = (cssRule.match(/\{/g) || []).length;
	const closeBraces = (cssRule.match(/\}/g) || []).length;
	
	if (openBraces !== closeBraces) {
		errors.push("Mismatched braces { } in CSS rule");
	}
	
	// Must contain the className
	if (!cssRule.includes(`.${className}`)) {
		warnings.push(`CSS rule should include .${className} selector`);
	}
	
	// Dangerous properties
	const dangerous = ['position: fixed', 'position: absolute', 'z-index: 9999'];
	dangerous.forEach(prop => {
		if (cssRule.toLowerCase().includes(prop.split(':')[0])) {
			warnings.push(`"${prop.split(':')[0]}" may cause layout issues`);
		}
	});
	
	return {
		isValid: errors.length === 0,
		errors,
		warnings
	};
}

export function generateDefaultCSSRule(className: string): string {
	return `.${className} {
	/* Add your styles here */
	font-weight: bold;
	color: var(--text-accent);
}

.${className}:hover {
	opacity: 0.8;
}`;
}