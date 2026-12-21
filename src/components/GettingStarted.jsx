import { useState, useEffect, useRef } from "react";
import { Link } from 'react-router-dom';
import { request } from "../services/socket.js";
import '../css/Cards.css';
import '../css/GettingStarted.css';

/**
 * How often the list asks the server which steps are done, while one is still open.
 */
const ASK_EVERY_MS = 15000;

/**
 * Where the browser notes that the Guide page was opened (Guide.jsx writes it), which ticks the list's first step.
 */
const GUIDE_READ_KEY = "guide_read";

/**
 * Whether the Guide page was opened in this browser. False when local storage is off.
 *
 * @returns {boolean}
 */
function guideRead() {
    try {
        return window.localStorage.getItem(GUIDE_READ_KEY) == "1";
    } catch (_error) {
        return false;
    }
}

/**
 * A name as the game shows it, the English (GL) client's first and the Japanese (JP) client's after it.
 *
 * @param {{gl: string, jp: string}} param0
 */
function InGame({ gl, jp }) {
    return <><b>{gl}</b> (JP: <b>{jp}</b>)</>;
}

/**
 * The Getting started list on Home: what a new install still has to do, in order. The first step is reading the
 * guide, ticked once the Guide page was opened in this browser; the others are ticked by the server once it sees
 * them done (`getSetupGuide`), each linked to the page that does it and to its part of the Guide page. Folded to
 * one line once every step is done. The panel's password is no step (the panel answers this computer alone): the
 * list only suggests changing it while it is still the default.
 *
 * @param {{connected: boolean, serverUrl?: string}} param0
 */
export default function GettingStarted({ connected, serverUrl }) {
    /**
     * @type {[import('../services/socket.js').RequestMap["getSetupGuide"]["response"]["payload"] | undefined, (any) => void]}
     */
    const [setup, setSetup] = useState();
    /**
     * Opened or folded by hand; until then the list is open while a step is left.
     *
     * @type {[boolean | undefined, (any) => void]}
     */
    const [open, setOpen] = useState();

    const finished = useRef(false);

    const read = guideRead();

    useEffect(() => {
        if (!connected) return undefined;

        let stop = false;

        const ask = async () => {
            if (finished.current) return;

            try {
                const res = await request("getSetupGuide", { guide: false });

                if (stop || res.type != "getSetupGuide") return;

                finished.current = Object.values(res.payload.steps).every(Boolean);

                setSetup(res.payload);
            } catch (error) {
                console.error(error);
            }
        };

        ask();

        const timer = setInterval(ask, ASK_EVERY_MS);

        return () => {
            stop = true;

            clearInterval(timer);
        };
    }, [connected]);

    if (setup == undefined) {
        return "";
    }

    const done = setup.steps;

    const patch = `Default_${setup.version}_Patch`;

    const steps = [
        {
            id: "guide",
            done: read,
            title: "Read the guide",
            to: "/guide",
            action: "the guide",
            text: <>It takes you from here to playing: what to install, how the game connects, your account and your events. The steps below are its short form.</>
        },
        {
            id: "assets",
            done: done.assets,
            title: "Install the game files",
            to: "/assets",
            action: "Assets",
            guide: "install-the-game-files",
            text: <>Install the package for your version and device, for example {setup.version} Android. It is about 20 GB and needs internet.</>
        },
        {
            id: "patch",
            done: done.patch,
            title: "Install the Default patch",
            to: "/patches",
            action: "Patches",
            guide: "install-the-default-patch",
            text: <>Install <b>{patch}</b>, then restart the server. The game cannot connect until both the game files and this patch are in.</>
        },
        {
            id: "player",
            done: done.player,
            title: "Install the game client and connect",
            to: "/clients",
            action: "Clients",
            guide: "5-the-game-client",
            text: <>
                Install the modified client on your device and start it. When it asks where the server is, enter{" "}
                {serverUrl ? <b>{serverUrl}</b> : "the address on this page"}. Later it is the gear icon on the title screen,{" "}
                <InGame gl="Server URL" jp="サーバーURL" />. This step ticks once the game has connected.
            </>
        },
        {
            id: "account",
            done: done.account,
            title: "Make your account and link your player",
            guide: "6-your-account-and-players",
            text: <>
                The game never asks for this, but the events page and moving your save need it. On the game's title screen tap{" "}
                <InGame gl="Transfer Data" jp="データ引き継ぎ" />, choose Create Account, log in, then tap Link to Account.
                From inside the game the title screen is under <InGame gl="Options" jp="オプション" />,{" "}
                <InGame gl="Title Screen" jp="タイトルへ" />.
            </>
        }
    ];

    const left = steps.filter((step) => !step.done).length;

    const shown = open == undefined ? left > 0 : open;

    const next = steps.find((step) => !step.done);

    return (
        <div className="card getting-started">
            <div className="getting-started-head">
                <span className="card-name">Getting started</span>
                <span className="sub-header">
                    {left == 0 ? "Setup is complete." : `${steps.length - left} of ${steps.length} done.`}
                </span>
                <Link className="hyperlink clicky" to="/guide">Read the guide</Link>
                <span className="hyperlink clicky" onClick={() => setOpen(!shown)}>{shown ? "Hide" : "Show"}</span>
            </div>
            {!shown ? "" :
                <>
                    <ol className="getting-started-list">
                        {steps.map((step) => (
                            <li key={step.id} className={step.done ? "getting-started-done" : (next && next.id == step.id ? "getting-started-next" : "")}>
                                <div className="getting-started-title">
                                    <span className="getting-started-mark">{step.done ? "✔" : "○"}</span>
                                    {step.title}
                                </div>
                                {step.done ? "" :
                                    <div className="getting-started-text">
                                        {step.text}
                                        <div className="getting-started-links">
                                            {step.to ? <Link className="hyperlink clicky" to={step.to}>{`Open ${step.action}`}</Link> : ""}
                                            {step.guide ? <Link className="hyperlink clicky" to={`/guide#${step.guide}`}>More in the guide</Link> : ""}
                                        </div>
                                    </div>
                                }
                            </li>
                        ))}
                    </ol>
                    <div className="getting-started-text getting-started-tip">
                        Then choose your limited-time events: in the game open <InGame gl="Notices" jp="お知らせ" />, then{" "}
                        <InGame gl="Event Select" jp="イベントセレクト" />, and log in with the account you made.{" "}
                        <Link className="hyperlink clicky" to="/guide#choosing-your-events">More in the guide</Link>
                    </div>
                    {!setup.default_password ? "" :
                        <div className="getting-started-text getting-started-tip">
                            Suggested: the panel&apos;s login is still <code>admin</code> / <code>password</code>. The panel only answers this computer, so that is safe as it is; change it if others use this computer.{" "}
                            <Link className="hyperlink clicky" to="/settings">Open Settings</Link>
                        </div>
                    }
                </>
            }
        </div>
    );
};
