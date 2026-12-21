import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { headingSlug } from "../services/headingSlug.js";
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
 * @param {boolean} [anchors] give every heading its anchor (`headingSlug`) as its id, written into the HTML
 * itself so it is still there after the page draws again
 * @returns {string}
 */
function markdownToSafeHtml(text, anchors) {
    hookLinks();

    const html = marked.parse(typeof text == "string" ? text : "", { gfm: true, breaks: true, async: false });

    const clean = DOMPurify.sanitize(/** @type {string} */ (html), {
        FORBID_TAGS: FORBID_TAGS,
        FORBID_ATTR: ["style"]
    });

    if (!anchors) {
        return clean;
    }

    const holder = document.createElement("template");

    holder.innerHTML = clean;

    const taken = new Set();

    for (const heading of holder.content.querySelectorAll("h1, h2, h3, h4")) {
        const base = headingSlug(heading.textContent || "");

        let id = base;

        for (let n = 1; taken.has(id); n++) {
            id = `${base}-${n}`;
        }

        taken.add(id);

        heading.id = id;
    }

    return holder.innerHTML;
};

/**
 * Renders a markdown string, sanitized.
 *
 * @param {{text: string, className?: string, anchors?: boolean}} props
 */
export default function Markdown({ text, className, anchors }) {
    const html = useMemo(() => markdownToSafeHtml(text, anchors), [text, anchors]);

    return <div className={`markdown${className ? " " + className : ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
