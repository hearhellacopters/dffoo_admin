import { useState, useEffect, useRef } from "react";
import { request, subscribeJobState, trackJob } from "./services/socket.js";
import Markdown from "./components/Markdown.jsx";
import "./css/Cards.css";
import "./css/Clients.css";
import "./css/Patches.css";
import "./css/Server.css";

/**
 * A size in bytes as MB
 *
 * @param {number} size
 */
function sizeText(size) {
    return size > 0 ? `${(size / 1048576).toFixed(1)} MB` : "";
};

/**
 * The build targets as people name them
 */
const TARGET_NAMES = {
    "win-x64": "Windows",
    "linux-x64": "Linux (x64)",
    "linux-arm64": "Linux (ARM64)",
    "mac-x64": "macOS (Intel)",
    "mac-arm64": "macOS (Apple Silicon)"
};

/**
 * A build target's name
 *
 * @param {string} target
 */
function targetName(target) {
    return TARGET_NAMES[target] || target || "this system";
};

/**
 * One build's card: file, size, hash, links
 *
 * @param {{build: import('./services/socket.js').RequestMap["getServerUpdate"]["response"]["payload"]["latest"]["build"]}} param0
 */
function BuildCard({ build }) {
    return (
        <div className="card">
            <div className="card-name">{targetName(build.target)}</div>
            <div className="sub-header card-meta">{[build.file, sizeText(build.size)].filter(Boolean).join(" · ")}</div>
            {build.mirrors.length == 0 ?
                // a build the list names and gives no link for: its zip is handed out
                <div className="sub-header" style={{fontSize: ".8rem"}}>No download link: this build is handed out. The zip you were given is checked against the hash below.</div>
                :
                <div className="card-links">
                    Download from:
                    {build.mirrors.map(mirror => (
                        <a key={mirror.key} className="clicky hyperlink" href={mirror.url} target="_blank" rel="noopener noreferrer">{mirror.name}</a>
                    ))}
                </div>
            }
            {build.sha256 ?
                <div className="sub-header card-hash" title="Check the file against this">sha256 {build.sha256}</div>
                : ""
            }
        </div>
    );
};

/**
 * One version's notes as a section of the card's markdown: "0.0.5 - 2026-12-14" as its heading, the way a patch's
 * changelog names a version. A heading inside the notes ("### Fixes") is put below it.
 *
 * @param {{version: string, released: string, desc: string}} note
 * @param {string} level the heading's markdown, "###" for a version shown, "####" for one in the history
 * @returns {string}
 */
function versionMarkdown(note, level) {
    const body = note.desc ? note.desc.replace(/^#{1,6}[ \t]+/gm, "##### ") : "No notes.";

    return `${level} ${note.version}${note.released ? ` - ${note.released}` : ""}\n${body}`;
};

/**
 * The server's notes as one card, laid out as a patch's are: the versions in notes open, the ones in history folded
 * under "Change history".
 *
 * @param {{version: string, notes: {version: string, released: string, desc: string}[], history?: {version: string, released: string, desc: string}[]}} param0
 */
function NotesCard({ version, notes, history = [] }) {
    const parts = notes.map(note => versionMarkdown(note, "###"));

    if (history.length > 0) {
        // the blank lines inside <details> are what makes the markdown in it render
        parts.push(`<details>\n<summary>Change history</summary>\n\n${history.map(note => versionMarkdown(note, "####")).join("\n\n")}\n\n</details>`);
    }

    return (
        <div className="card">
            <div className="card-name">{`DFFOO Server - v${version}`}</div>
            <Markdown className="card-notes sub-header" text={parts.join("\n\n")} />
        </div>
    );
};

/**
 * Server page: this server's version and its own release notes (read from the RELEASE_NOTES.md beside the server,
 * so they show offline and for a build no list names), the newest release and what changed since, and the update itself
 * (download, check and stage, then restart to apply). The server does the work (src/server_update.js); a
 * packaged server applies an update through its launcher, a source run is updated with git.
 *
 * A build may be listed with no download link (every build before 1.0.0: the zips are handed to testers). The page
 * then says where the zip goes, the server's update folder, and installs it from there once the server finds it
 * (`latest.local`); the server checks its hash against the list, as it does a download's. The zip is kept after
 * the install unless "delete after" is ticked, the same option the Patches page has.
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Server({ connected }){
    /**
     * @type {[import('./services/socket.js').RequestMap["getServerUpdate"]["response"]["payload"] | undefined, (any)=> void]}
     */
    const [data      , setData      ] = useState();

    const [loading   , setLoading   ] = useState(false);

    const [error     , setError     ] = useState();
    /**
     * The server's job slot, see `subscribeJobState`
     *
     * @type {[import('./services/socket.js').JobState, (any)=> void]}
     */
    const [job       , setJob       ] = useState({ running: false, jobId: null, type: null, task: "", status: "", progress: 0, success: undefined });
    /**
     * The last download's outcome, shown under the buttons
     *
     * @type {[{success: boolean, status: string} | undefined, (any)=> void]}
     */
    const [lastJob   , setLastJob   ] = useState();
    /**
     * Set once "Restart to update" was accepted: the server is going down
     */
    const [restarting, setRestarting] = useState(false);

    const [showOthers, setShowOthers] = useState(false);

    /**
     * Delete the update's zip once it is installed, as the Patches page's option
     *
     * @type {[boolean, (any)=> void]}
     */
    const [deleteAfter, setDeleteAfter] = useState(false);
    /**
     * The download job last seen running, to notice its completion
     *
     * @type {import('react').MutableRefObject<number?>}
     */
    const followedJob = useRef(null);

    useEffect(()=>{
        (async () => {
            if (connected) {
                setRestarting(false);

                await load();
            }
        })();
    // runs when the connection comes up
    },[connected]);

    useEffect(() => {
        if (!restarting || connected) {
            return;
        }
        // the panel's login token lives in the server process, so the new server does not know this tab's: once it
        // answers, the page is loaded again (the browser sends the saved login, the server a new token)
        const timer = setInterval(async () => {
            try {
                const res = await fetch(window.location.href, { cache: "no-store", credentials: "include" });

                if (res.ok) {
                    clearInterval(timer);

                    window.location.reload();
                }
            } catch (_error) {
                // still down
            }
        }, 3000);

        return () => clearInterval(timer);
    }, [restarting, connected]);

    useEffect(() => subscribeJobState(setJob), []);

    useEffect(() => {
        if (job.running) {
            if (job.type == "downloadServerUpdate") {
                followedJob.current = job.jobId;
            }

            return;
        }

        if (followedJob.current == null || followedJob.current !== job.jobId) {
            return;
        }

        followedJob.current = null;

        setLastJob({ success: !!job.success, status: job.status });

        load();

    }, [job]);

    async function load() {
        setLoading(true);

        setError();

        try {
            const res = await request("getServerUpdate", {});

            if (res.type == "getServerUpdate") {
                setData(res.payload);
            } else {
                setError(res.payload.message);
            }
        } catch (err) {
            console.error(err);

            setError("The server did not answer.");
        }

        setLoading(false);
    };

    async function download() {
        if (job.running || data == undefined || !data.latest) {
            return;
        }

        const question = data.latest.local
            ? `Install server v${data.latest.version} from ${data.latest.local}? It is checked and kept ready; nothing changes until you restart to update.`
            : `Download server v${data.latest.version} for ${targetName(data.running.target)}? It is checked and kept ready; nothing changes until you restart to update.`;

        if (!confirm(question)) {
            return;
        }

        setLastJob();

        const res = await request("downloadServerUpdate", { deleteAfter: deleteAfter });

        if (res.type == "error") {
            setLastJob({ success: false, status: res.payload.message });

            return;
        }

        trackJob(res.payload.jobId, "downloadServerUpdate", res.payload.status);
    };

    async function restartToUpdate() {
        if (job.running || data == undefined || data.staged == null) {
            return;
        }

        if (!confirm(`Restart to update to v${data.staged.version}? The server stops (players are disconnected), the update is applied and the server starts again. If the new server does not start, the old one is put back.`)) {
            return;
        }

        const res = await request("restartToUpdate", {});

        if (res.type == "error" || !res.payload.success) {
            setLastJob({ success: false, status: res.payload.message });

            return;
        }

        setRestarting(true);

        setLastJob({ success: true, status: res.payload.message });
    };

    async function discard() {
        if (job.running || data == undefined || data.staged == null) {
            return;
        }

        if (!confirm(`Delete the v${data.staged.version} that is ready to apply?`)) {
            return;
        }

        await request("discardServerUpdate", {});

        setLastJob();

        load();
    };

    const downloading = job.running && job.type == "downloadServerUpdate";

    const otherJob = job.running && job.type != "downloadServerUpdate";

    const running = data == undefined ? undefined : data.running;

    const stagedNewest = data != undefined && data.staged != null && data.latest != null && data.staged.version == data.latest.version;
    /**
     * The zip found on this machine that may be the update (its name), "" when there is none
     */
    const localFile = data != undefined && data.latest != null && data.latest.local ? data.latest.local : "";
    /**
     * The update is listed with no download link: its zip is handed out and goes in the update folder
     */
    const handedOut = data != undefined && data.latest != null && data.latest.build != null && data.latest.build.mirrors.length == 0;

    const dropFolder = data != undefined && data.dropFolder ? data.dropFolder : "the update folder beside the server";
    /**
     * This server's own notes: the running version's first, then the earlier ones
     */
    const notes = data == undefined || !Array.isArray(data.notes) ? [] : data.notes;

    const ownNotes = notes.length > 0 && running != undefined && notes[0].version == running.version ? notes[0] : undefined;

    // the list's notes for the version this server already is are the same text: shown once, from the server's own file
    const listRepeatsOwn = data != undefined && !data.update && data.latest != null && ownNotes != undefined && data.latest.version == ownNotes.version;

    const notesBlock = notes.length == 0 ? "" : (
        <div className="server-section">
            <div>{ownNotes != undefined ? "What's in this version:" : "Release notes:"}</div>
            <hr/>
            <NotesCard version={notes[0].version} notes={notes.slice(0, 1)} history={notes.slice(1)} />
        </div>
    );

    const updateBlock = data == undefined || !data.update ? "" : (
        <div className="server-update">
            <div className="color-yellow">{`⚠️ Server v${data.latest ? data.latest.version : ""} is out.`}</div>
            {!data.canApply || stagedNewest ? "" :
                <div className="patches-options" style={{margin: "0px"}} title="Deletes the update's zip file once it is unpacked and checked">
                    <input
                        type="checkbox"
                        name="deleteAfter"
                        id="deleteAfter"
                        checked={deleteAfter}
                        onChange={() => setDeleteAfter((prevValue)=>!prevValue)}
                    />
                    <label htmlFor="deleteAfter">
                        &nbsp;Delete the zip file after install?
                    </label>
                </div>
            }
            {data.canApply ?
                <div className="server-actions">
                    {stagedNewest ?
                        <>
                            <div className={`general-btn${otherJob || restarting ? "-inactive" : ""} server-btn`} onClick={restartToUpdate}>Restart to update</div>
                            <div className={`general-btn${otherJob || restarting ? "-inactive" : ""} server-btn`} onClick={discard}>Delete download</div>
                            <span className="sub-header">{`v${data.staged.version} is unpacked and checked.`}</span>
                        </>
                        : handedOut && localFile == "" ?
                            <div className="sub-header server-why">
                                {`v${data.latest.version} is not downloaded from here. Put the zip you were given, `}
                                <b>{data.latest.build.file}</b>
                                {", in the server's update folder:"}
                                <div className="server-path">{dropFolder}</div>
                                Then choose "Refresh". The zip is checked against the list before anything is installed.
                            </div>
                            :
                            <>
                                <div className={`general-btn${downloading || otherJob ? "-inactive" : ""} server-btn`} onClick={download}>
                                    {localFile != "" ?
                                        (downloading ? "Installing..." : `Install v${data.latest.version}`)
                                        :
                                        (downloading ? "Downloading..." : `Download v${data.latest.version}`)
                                    }
                                </div>
                                {localFile == "" ? "" :
                                    <span className="sub-header">{`${localFile} was found on this machine. It is checked against the list, then unpacked.`}</span>
                                }
                            </>
                    }
                </div>
                :
                <div className="sub-header server-why">{data.whyNot}</div>
            }
            {downloading ?
                <div className="server-job">
                    <div>{job.task || "Starting..."}</div>
                    <progress style={{width:"100%"}} value={job.progress} max={100}>{`${job.progress}%`}</progress>
                    <div className="sub-header">{job.status}</div>
                </div>
                : otherJob ?
                    <div style={{fontSize: ".8rem"}} className="color-yellow">⚠️ Another job is running on the server. Wait for it to finish.</div>
                    : ""
            }
            {lastJob == undefined ? "" :
                <div style={{fontSize: ".8rem"}} className={lastJob.success ? "color-green" : "color-red"}>{lastJob.status}</div>
            }
            {restarting ?
                <div style={{fontSize: ".8rem"}} className="color-yellow">⚠️ The server is updating. This page reconnects when it is back up.</div>
                : ""
            }
        </div>
    );

    return (
        <div className='main-holder'>
            <h3>
                Server
                <div className='sub-header'>
                    Server version and updates.
                </div>
            </h3>
            <div>General Info:</div>
            <hr/>
            <div style={{fontSize: "0.8rem"}}>
                <ul style={{paddingInlineStart:"1.5rem", marginBlockEnd: "0rem"}}>
                    <li>A new server version is checked against the list's hash and signature and every file's hash, then kept ready until you restart to update.</li>
                    <li>Updating replaces only the server's own files that changed. Your settings (.env), saves (db), assets, patches and logs are never touched.</li>
                    <li>A new version may fix saved data on its first start. db is copied to db/upgrade_backups before that.</li>
                    <li>If the new server does not start, the old one is put back. The replaced files stay in update/rollback.</li>
                    <li>Without an internet connection the server runs as usual; only checking for and downloading an update needs one.</li>
                    <li>There is an option to keep the downloaded zip files or <span className="color-yellow">delete after</span> install (if you wish to back them up).</li>
                </ul>
            </div>
            <div style={{marginTop: "10px"}} className="clients-header">
                This server:
                <div className={`general-btn${loading || !connected ? "-inactive" : ""} clients-btn`} onClick={() => !loading && connected && load()}>
                    {loading ? "Refreshing..." : "Refresh"}
                </div>
            </div>
            <hr/>
            {error == undefined ? "" :
                <div style={{fontSize: ".8rem"}} className="color-red">{error}</div>
            }
            {running == undefined ? "" :
                <div className="server-info">
                    <div><span className="server-version">{`v${running.version}`}</span>{`  ${targetName(running.target)}`}</div>
                    <div className="sub-header">
                        {[
                            running.channel == "beta" ? "beta channel" : "release channel",
                            running.packaged ? "built app" : "running from source",
                            data.update ? "" : (data.offline ? "" : "up to date")
                        ].filter(Boolean).join(" · ")}
                    </div>
                    {data.last == null ? "" :
                        <div style={{fontSize: ".8rem"}} className={data.last.ok ? "sub-header" : "color-red"}>
                            {data.last.ok ?
                                `Last update: v${data.last.from || "?"} to v${data.last.to} on ${new Date(data.last.at).toLocaleString()}.`
                                :
                                `The update to v${data.last.to} on ${new Date(data.last.at).toLocaleString()} was not applied: ${data.last.message}`
                            }
                        </div>
                    }
                    {!data.offline ? "" :
                        <div style={{fontSize: ".8rem"}} className="color-yellow">{`⚠️ Offline: ${data.message}`}</div>
                    }
                </div>
            }
            {updateBlock}
            {notesBlock}
            {data == undefined || data.offline ? "" :
                data.latest == null ?
                    <div className="server-section">
                        <div className="sub-header" style={{fontSize: ".8rem"}}>{data.message}</div>
                        {data.legacyUrls.length == 0 ? "" :
                            <div className="card-links">
                                Download from:
                                {data.legacyUrls.map((url, index) => (
                                    <a key={url.url} className="clicky hyperlink" href={url.url} target="_blank" rel="noopener noreferrer">{url.title || `Link ${index + 1}`}</a>
                                ))}
                            </div>
                        }
                    </div>
                    :
                    <div className="server-section">
                        {listRepeatsOwn ? "" :
                            <>
                                <div>{data.update ? "What changed:" : `Release notes, v${data.latest.version}:`}</div>
                                <hr/>
                                <NotesCard
                                    version={data.latest.version}
                                    notes={data.update && data.changes.length > 0 ? data.changes : [{ version: data.latest.version, released: data.latest.released, desc: data.latest.desc }]}
                                />
                            </>
                        }
                        <div style={{marginTop: "10px"}}>{handedOut ? `The v${data.latest.version} builds:` : `Download v${data.latest.version} by hand:`}</div>
                        <hr/>
                        {data.latest.build == null ?
                            <div className="sub-header" style={{fontSize: ".8rem"}}>{`No build for ${targetName(running.target)}.`}</div>
                            :
                            <BuildCard build={data.latest.build} />
                        }
                        {data.latest.others.length == 0 ? "" :
                            <div>
                                <div className="hyperlink clicky server-others" onClick={() => setShowOthers(!showOthers)}>
                                    {showOthers ? "Hide the other systems" : `Other systems (${data.latest.others.length})`}
                                </div>
                                {showOthers ? <div className="card-list">{data.latest.others.map(build => <BuildCard key={build.target} build={build} />)}</div> : ""}
                            </div>
                        }
                    </div>
            }
        </div>
    )
}
