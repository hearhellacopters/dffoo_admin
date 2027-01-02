import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from 'react-router-dom';
import { request } from "./services/socket.js";
import { headingSlug } from "./services/headingSlug.js";
import Markdown from "./components/Markdown.jsx";
import { PageHeader } from "./components/Page.jsx";
import './css/Cards.css';
import './css/Guide.css';

/**
 * Where the browser notes that this page was opened, which ticks the first step of Home's Getting started list
 * (GettingStarted.jsx reads it).
 */
const GUIDE_READ_KEY = "guide_read";

/**
 * A markdown text cut at its headings of one level. A line of a code block is never one.
 *
 * @param {string} text
 * @param {string} mark the heading's markdown, "## " or "### "
 * @returns {{intro: string, parts: {id: string, title: string, text: string}[]}} what stands before the first
 * heading, then each heading with the text under it
 */
function cut(text, mark) {
    /** @type {string[]} */
    const intro = [];

    /** @type {{id: string, title: string, lines: string[]}[]} */
    const parts = [];

    let fenced = false;

    for (const line of text.split("\n")) {
        if (line.trim().startsWith("```")) {
            fenced = !fenced;
        }

        if (!fenced && line.startsWith(mark)) {
            const title = line.substring(mark.length).replace(/[`*]/g, "").trim();

            parts.push({ id: headingSlug(title), title: title, lines: [] });
        } else {
            (parts.length == 0 ? intro : parts[parts.length - 1].lines).push(line);
        }
    }

    return {
        intro: intro.join("\n").trim(),
        parts: parts.map((part) => ({ id: part.id, title: part.title, text: part.lines.join("\n").trim() }))
    };
};

/**
 * What is inside a section. One that is nothing but a list of `### ` entries (Troubleshooting, Updating) shows them
 * folded, so the one wanted is found by its name; any other is its text as it is.
 *
 * @param {{text: string}} props
 */
function SectionBody({ text }) {
    const entries = useMemo(() => cut(text, "### "), [text]);

    if (entries.intro != "" || entries.parts.length == 0) {
        return <Markdown text={text} className="guide-text" anchors={true} />;
    }

    return (
        <div className="guide-entries">
            {entries.parts.map((entry) => (
                <details key={entry.id} id={entry.id} className="guide-entry">
                    <summary>{entry.title}</summary>
                    <Markdown text={entry.text} className="guide-text" anchors={true} />
                </details>
            ))}
        </div>
    );
};

/**
 * The Guide page: the server's own `USER_GUIDE.md` (`getSetupGuide`), the file every package ships, shown as its
 * sections, each folded under its name. It is read off the server's disk, so it is the guide of the build that is
 * running and it is there with no internet.
 *
 * @param {{connected: boolean}} param0
 */
export default function Guide({ connected }) {
    /**
     * The guide's markdown; "" when the server has no guide file.
     *
     * @type {[string | undefined, (any) => void]}
     */
    const [guide, setGuide] = useState();

    const location = useLocation();

    useEffect(() => {
        (async () => {
            if (connected && guide == undefined) {
                try {
                    const res = await request("getSetupGuide");

                    if (res.type == "getSetupGuide") {
                        setGuide(res.payload.guide || "");
                    } else {
                        console.error(res.payload.message);
                    }
                } catch (error) {
                    console.error(error);
                }
            }
        })();
    // runs when the connection comes up, the guard makes any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [connected]);

    /**
     * The guide on the page.
     *
     * @type {import('react').MutableRefObject<HTMLDivElement?>}
     */
    const holder = useRef(null);

    /**
     * Brings a section to the top of the page, opening what it is folded in.
     *
     * @param {string} id
     */
    const show = (id) => {
        const target = id ? document.getElementById(decodeURIComponent(id)) : null;

        if (target) {
            for (let fold = target.closest("details"); fold; fold = fold.parentElement && fold.parentElement.closest("details")) {
                fold.open = true;
            }

            target.scrollIntoView({ block: "start" });
        }
    };

    /**
     * Opens or folds every section.
     *
     * @param {boolean} open
     */
    const foldAll = (open) => {
        if (holder.current) {
            holder.current.querySelectorAll("details").forEach((fold) => {
                fold.open = open;
            });
        }
    };

    /**
     * The guide's sections, its `## ` headings; the page names the guide itself, so its title line is left out.
     */
    const sections = useMemo(() => cut((guide || "").replace(/^# .*\n/, ""), "## "), [guide]);

    // the guide is on the page: Home's list has its first step done
    useEffect(() => {
        if (guide) {
            try {
                window.localStorage.setItem(GUIDE_READ_KEY, "1");
            } catch (_error) {
                // no local storage: the step simply stays open
            }
        }
    }, [guide]);

    // a link that came with a section (Home's "More in the guide") lands on it, once the guide is on the page
    // and whenever the section named changes
    useEffect(() => {
        if (guide) {
            show(location.hash.substring(1));
        }
    }, [guide, location.hash]);

    /**
     * A link to one of the guide's own sections moves the page there; any other link opens in a new tab.
     *
     * @param {import('react').MouseEvent} event
     */
    const follow = (event) => {
        const link = /** @type {HTMLElement} */ (event.target).closest("a");

        const href = link ? link.getAttribute("href") : null;

        if (href && href.startsWith("#")) {
            event.preventDefault();

            show(href.substring(1));
        }
    };

    return (
        <div className='main-holder'>
            <PageHeader title="Guide" sub="Setting up and running the server, from the guide that came with this build." />
            {guide == undefined ? "" : guide == "" ?
                <div style={{fontSize: ".8rem"}} className="color-yellow">
                    ⚠️ The guide file (USER_GUIDE.md) is not in the server&apos;s folder.
                </div>
                :
                <div className="guide" onClick={follow} ref={holder}>
                    {sections.intro == "" ? "" : <Markdown text={sections.intro} className="guide-text" />}
                    <div className="guide-tools">
                        <span className="hyperlink clicky" onClick={() => foldAll(true)}>Open all</span>
                        <span className="hyperlink clicky" onClick={() => foldAll(false)}>Close all</span>
                    </div>
                    {sections.parts.map((section) => (
                        <details key={section.id} id={section.id} className="card guide-section">
                            <summary>{section.title}</summary>
                            <SectionBody text={section.text} />
                        </details>
                    ))}
                </div>
            }
        </div>
    );
};
