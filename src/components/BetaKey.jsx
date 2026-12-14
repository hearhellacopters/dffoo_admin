import { useEffect, useRef, useState } from "react";
import { request } from "../services/socket.js";
import '../css/BetaKey.css';

/**
 * How often the card asks again while a key is needed, so a key typed in the server's terminal
 * takes the card away too.
 */
const POLL_MS = 5000;

/**
 * The invite key of a beta build, entered on the panel (beta scaffolding: delete this component, its
 * CSS and its line in Layout.jsx once the beta is over, as dffoo_server's _beta/ goes).
 *
 * While the server has no key it runs the admin panel alone and this card sits on top of every page.
 * A server that is not a beta build answers `betaState` with an error ("Unknown action"), and the card
 * never shows.
 *
 * @param {{connected: boolean}} param0
 */
export default function BetaKey({ connected }) {
    /**
     * @type {[import('../services/socket.js').RequestMap["betaState"]["response"]["payload"] | null | undefined, (any) => void]}
     */
    const [state, setState] = useState();

    const [key, setKey] = useState("");

    const [busy, setBusy] = useState(false);

    const [message, setMessage] = useState("");

    const [accepted, setAccepted] = useState("");
    /**
     * Set once there is nothing more to ask: the key is in, none is needed, or this is no beta build.
     */
    const settled = useRef(false);

    useEffect(() => {
        if (!connected) return;

        let stop = false;

        const ask = async () => {
            if (settled.current) return;

            const res = await request("betaState");

            if (stop) return;

            if (res.type == "betaState") {
                if (res.payload.registered || !res.payload.required) settled.current = true;

                setState(res.payload);
            } else if (res.payload && res.payload.message == "Unknown action") {
                // not a beta build
                settled.current = true;

                setState(null);
            }
        };

        ask();

        const timer = setInterval(ask, POLL_MS);

        return () => {
            stop = true;

            clearInterval(timer);
        };
    }, [connected]);

    const submit = async () => {
        if (busy || key.trim() == "") return;

        setBusy(true);

        setMessage("Checking the key...");

        const res = await request("betaKey", { key: key.trim() });

        setBusy(false);

        if (res.type == "betaKey" && res.payload.ok) {
            setMessage("");

            setKey("");

            setAccepted(res.payload.name || " ");

            settled.current = true;

            setState(Object.assign({}, state, { registered: true, name: res.payload.name || "" }));
        } else if (res.type == "betaKey") {
            setMessage(res.payload.msg + (res.payload.offline ? " The key is checked online once, so this needs an internet connection." : ""));
        } else {
            setMessage(res.payload && res.payload.message ? res.payload.message : "The server did not answer.");
        }
    };

    if (!state || !state.required) return "";

    if (state.registered) {
        if (accepted == "") return "";

        return (
            <div className="beta-key beta-key-done">
                ✅ Invite key accepted{accepted.trim() != "" ? `, registered to ${accepted.trim()}` : ""}. The game server is starting: follow it in the console below.
            </div>
        );
    }

    return (
        <div className="beta-key">
            <div className="color-yellow">⚠️ Beta test build: enter your invite key</div>
            <div className="beta-key-text">
                Only the admin panel runs until the invite key you were sent is entered, once.
                {state.terminal ? " The server's terminal is asking for it too; either one works." : ""}
            </div>
            <div className="beta-key-row">
                <input
                    type="text"
                    name="beta_key"
                    id="beta_key"
                    value={key}
                    disabled={busy}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="DFFOO-XXXXX-XXXXX-XXXXX"
                    onChange={(e) => setKey(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key == "Enter") submit();
                    }}
                />
                <div
                    title="Check the key and start the server."
                    onClick={submit}
                    className={busy || key.trim() == "" ? "general-btn-inactive" : "general-btn"}
                >
                    Register
                </div>
            </div>
            {message == "" ? "" :
                <div className={busy ? "beta-key-text" : "beta-key-text color-red"}>{message}</div>
            }
        </div>
    );
};
