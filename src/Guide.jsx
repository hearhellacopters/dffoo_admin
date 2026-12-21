import { useState, useEffect, useMemo } from "react";
import { useLocation } from 'react-router-dom';
import { request } from "./services/socket.js";
import { headingSlug } from "./services/headingSlug.js";
import Markdown from "./components/Markdown.jsx";
import './css/Guide.css';

/**
 * Where the browser notes that this page was opened, which ticks the first step of Home's Getting started list
 * (GettingStarted.jsx reads it).
 */
const GUIDE_READ_KEY = "guide_read";

/**
 * The Guide page: the server's own `USER_GUIDE.md` (`getSetupGuide`), the file every package ships, shown as a
 * page with its sections listed first. It is read off the server's disk, so it is the guide of the build that is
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
     * Brings a section to the top of the page.
     *
     * @param {string} id
     */
    const show = (id) => {
        const target = id ? document.getElementById(decodeURIComponent(id)) : null;

        if (target) {
            target.scrollIntoView({ block: "start" });
        }
    };

    /**
     * The guide's sections, its `## ` headings, for the contents list. A line of a code block is never one.
     *
     * @type {{id: string, text: string}[]}
     */
    const sections = useMemo(() => {
        const found = [];

        let fenced = false;

        for (const line of (guide || "").split("\n")) {
            if (line.trim().startsWith("```")) {
                fenced = !fenced;
            } else if (!fenced && line.startsWith("## ")) {
                const text = line.substring(3).replace(/[`*]/g, "").trim();

                found.push({ id: headingSlug(text), text: text });
            }
        }

        return found;
    }, [guide]);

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
            <h3>
                Guide
                <div className='sub-header'>
                    Setting up and running the server, from the guide that came with this build.
                </div>
            </h3>
            {guide == undefined ? "" : guide == "" ?
                <div style={{fontSize: ".8rem"}} className="color-yellow">
                    ⚠️ The guide file (USER_GUIDE.md) is not in the server&apos;s folder.
                </div>
                :
                <div className="guide" onClick={follow}>
                    {sections.length == 0 ? "" :
                        <div className="card guide-contents">
                            <div className="card-name">Contents</div>
                            {sections.map((section) => (
                                <a key={section.id} className="hyperlink clicky" href={`#${section.id}`}>{section.text}</a>
                            ))}
                        </div>
                    }
                    <Markdown text={guide} className="guide-text" anchors={true} />
                </div>
            }
        </div>
    );
};
