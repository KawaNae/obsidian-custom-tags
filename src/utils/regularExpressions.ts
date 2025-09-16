import { CustomTagsSettings } from '../settings/CustomTagsSettings';

// Legacy static patterns (for backward compatibility)
export const PREFIX = /\{double\}/g;
export const SUFFIX = /\{\/double\}/g;

export interface RegExMatch {
	index: number;
	value: string;
	end: number;
	tagName?: string; // Add tag name to match result
}

// Generate dynamic regex patterns for all enabled tags
export function generateTagPatterns(settings: CustomTagsSettings): { prefixPattern: RegExp, suffixPattern: RegExp } {
	const enabledTags = settings.tags.filter(tag => tag.enabled);
	
	if (enabledTags.length === 0) {
		// Fallback to legacy pattern
		return {
			prefixPattern: PREFIX,
			suffixPattern: SUFFIX
		};
	}
	
	// Create pattern that matches any enabled tag
	const tagNames = enabledTags.map(tag => escapeRegExp(tag.name)).join('|');
	const prefixPattern = new RegExp(`\\{(${tagNames})\\}`, 'g');
	const suffixPattern = new RegExp(`\\{\\/(${tagNames})\\}`, 'g');
	
	return { prefixPattern, suffixPattern };
}

// Get tag name from a match
export function extractTagName(match: string): string {
	const tagMatch = match.match(/\{(.*?)\}/);
	return tagMatch ? tagMatch[1].replace('/', '') : '';
}

// Escape special regex characters
function escapeRegExp(string: string): string {
	return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}