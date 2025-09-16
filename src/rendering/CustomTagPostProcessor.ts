import { MarkdownPostProcessorContext } from 'obsidian';
import { generateTagPatterns, extractTagName, RegExMatch } from '../utils/regularExpressions';
import { CustomTagsSettings } from '../settings/CustomTagsSettings';

export const customTagPostProcessor = (el: HTMLElement, context: MarkdownPostProcessorContext, settings: CustomTagsSettings) => {
	const { prefixPattern } = generateTagPatterns(settings);
	
	if (!el.innerHTML.match(prefixPattern)) {
		return;
	}

	const emergencyCopy = el.cloneNode(true);

	try {
		rebuildNode(el, settings);
	} catch (e) {
		console.error(`Error in rebuildNode: ${e}`);
		el.childNodes.forEach(c => {
			c.parentNode?.removeChild(c);
		});

		emergencyCopy.childNodes.forEach(c => {
			el.appendChild(c);
		});
	}
};

function rebuildNode(node: Node, settings: CustomTagsSettings, level: number = 0, nodeStack: Node[] = []): Node {
	if (node.nodeName === 'CODE') {
		return node;
	}

	if (level > 1000) {
		console.error("Error: reached depth 1000 in recursion");
		return node;
	}

	let lastLength = node.childNodes.length;

	for (let i = 0; i < node.childNodes.length; i++) {
		lastLength = node.childNodes.length;
		let childNode: Node = node.childNodes.item(i);
		const text = childNode.nodeValue;

		if ((nodeStack.last() != undefined) && (nodeStack.last() != childNode) && 
			!(childNode.compareDocumentPosition(nodeStack.last()!) & Node.DOCUMENT_POSITION_CONTAINS)) {
			
			childNode.parentNode?.removeChild(childNode);
			nodeStack.last()?.appendChild(childNode);

			if (lastLength > node.childNodes.length) {
				i -= lastLength - node.childNodes.length;
			}
		}

		if (childNode.nodeType != Node.TEXT_NODE) {
			childNode = rebuildNode(childNode, settings, level + 1, nodeStack);
			continue;
		}

		if (text == null || text == "") {
			continue;
		}

		const { prefixPattern, suffixPattern } = generateTagPatterns(settings);
		let prefix = getFirstMatch(text, prefixPattern);
		let suffix = getFirstMatch(text, suffixPattern);

		if (prefix == null && suffix == null) {
			continue;
		}

		let nextPrefixPosition = prefix != null ? prefix.index : Number.POSITIVE_INFINITY;
		let nextSuffixPosition = suffix != null ? suffix.index : Number.POSITIVE_INFINITY;

		if (nextPrefixPosition == nextSuffixPosition) {
			console.error("Error: nextPrefixPosition and nextSuffixPosition are the same");
			return node;
		}

		if (nextPrefixPosition < nextSuffixPosition) {
			// Handle opening tag
			prefix = prefix!;

			let textBeforeDelim = text.slice(0, nextPrefixPosition);
			let textAfterDelim = text.slice(prefix.end);

			// Extract tag name and find corresponding CSS class
			const tagName = extractTagName(prefix.value);
			const tagConfig = settings.tags.find(tag => tag.enabled && tag.name === tagName);
			const className = tagConfig ? tagConfig.className : `custom-${tagName}`;

			// Create the tag element
			let tagSpan = document.createElement("span");
			tagSpan.addClass(className);

			// Set text in current node and create tag node
			childNode.nodeValue = textBeforeDelim;
			childNode.parentNode?.insertAfter(tagSpan, childNode);

			// Add the rest of the text
			let newNode = document.createTextNode(textAfterDelim);
			tagSpan.appendChild(newNode);

			// Set the tagSpan to be the new parent
			nodeStack.push(tagSpan);

			continue;
		}

		// Handle closing tag
		let textBeforeDelim = text.slice(0, nextSuffixPosition);
		let textAfterDelim = text.slice(suffix!.end);

		childNode.nodeValue = textBeforeDelim;

		let prevNode = nodeStack.pop()!;

		let newNode = document.createTextNode(textAfterDelim);
		prevNode.parentNode?.insertAfter(newNode, prevNode);

		continue;
	}
	return node;
}

function getFirstMatch(text: string, regex: RegExp): RegExMatch | null {
	const regexCopy = new RegExp(regex.source, 'g');
	let m = regexCopy.exec(text);

	if (m !== null) {
		return {
			index: m.index,
			value: m[0],
			end: m.index + m[0].length
		};
	}

	return null;
}