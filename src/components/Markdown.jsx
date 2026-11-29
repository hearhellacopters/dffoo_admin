import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import "../css/Markdown.css";

/**
 * Tags a description may not carry even after the markdown: no styles that
 * reach outside the card, no forms, no media pulled from elsewhere.
 */
const FORBID_TAGS = ["style", "form", "input", "button", "textarea", "select", "img", "video", "audio", "iframe", "object", "embed", "svg", "math"];

let hooked = false;

/**
 * Every link opens in a new tab, never in place of the panel.
 */
function hookLinks() {
    if (hooked) {
        return;
    }

    hooked = true;

    DOMPurify.addHook("afterSanitizeAttributes", (node) => {
        if (node.tagName == "A") {
            node.setAttribute("target", "_blank");

            node.setAttribute("rel", "noopener noreferrer");
        }
    });
};

/**
 * Markdown text (GitHub flavour, raw HTML such as `<details><summary>` allowed)
 * to safe HTML: parsed by marked, then cleaned by DOMPurify, so a patch
 * description can never run a script or reach outside its card.
 *
 * @param {string} text
 * @returns {string}
 */
function markdownToSafeHtml(text) {
    hookLinks();

    const html = marked.parse(typeof text == "string" ? text : "", { gfm: true, breaks: true, async: false });

    return DOMPurify.sanitize(/** @type {string} */ (html), {
        FORBID_TAGS: FORBID_TAGS,
        FORBID_ATTR: ["style"]
    });
};

/**
 * Renders a markdown string, sanitized.
 *
 * @param {{text: string, className?: string}} props
 */
export default function Markdown({ text, className }) {
    const html = useMemo(() => markdownToSafeHtml(text), [text]);

    return <div className={`markdown${className ? " " + className : ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
