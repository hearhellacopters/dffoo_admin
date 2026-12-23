import { useState, useRef, useEffect } from "react";
import { subscribeJobState, trackJob, request } from "./services/socket.js";
import Markdown from "./components/Markdown.jsx";
import "./css/Cards.css";
import "./css/Clients.css";
import "./css/Patches.css";

const PAGE_SIZE = 5;

/**
 * The job types this page follows
 */
const PATCH_JOBS = ["installPatch", "uninstallPatch"];

/**
 * A patch job, or one of unknown kind (started by another tab), is shown on this page
 *
 * @param {string?} type
 */
function isPatchJob(type) {
    return type == null || PATCH_JOBS.includes(type);
};

/**
 * Readable name of a job type
 *
 * @param {string?} type
 */
function jobLabel(type) {
    switch (type) {
        case "installPatch":
            return "Patch install";
        case "uninstallPatch":
            return "Patch uninstall";
        case "installAsset":
            return "Asset package install";
        case "uninstallAsset":
            return "Asset package uninstall";
        case "downloadServerUpdate":
            return "The server update download";
        default:
            return "Server job";
    }
};

/**
 * Patches page
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Patches({ connected, setNeedsRestart }) {
    /**
     * @type {[import('./services/socket.js').RequestMap["getConstValues"]["response"]["payload"], (any)=> void]}
     */
    const [currentConsts, setCurrentConsts] = useState();
    /**
     * @type {[import('./services/socket.js').RequestMap["getPatches"]["response"]["payload"], (any)=> void]}
     */
    const [patchData    , setPatchData    ] = useState();
    /**
     * Why the patch list could not be read (offline, or the gateway blocked); the page shows it in place of the list
     *
     * @type {[string | undefined, (any)=> void]}
     */
    const [patchError   , setPatchError   ] = useState();
    /**
     * @type {[import('./services/socket.js').RequestMap["getServerDB"]["response"]["payload"], (any)=> void]}
     */
    const [serverDB     , setServerDB     ] = useState();
    /**
     * @type {[boolean, (any)=> void]}
     */
    const [deleteAfter  , setDeleteAfter  ] = useState(false);
    /**
     * The server's job slot, see `subscribeJobState`
     *
     * @type {[import('./services/socket.js').JobState, (any)=> void]}
     */
    const [job          , setJob          ] = useState({ running: false, jobId: null, type: null, name: null, task: "", status: "", progress: 0, success: undefined });
    /**
     * The running patch job as shown, in the card of the patch `name`: the server
     * names it, so a page left and come back to, a reload and another tab all show
     * it there. `null` for a job of unknown kind.
     *
     * @type {[{name: string?, type: string?, progress: number, status: string, task: string} | undefined, (any)=> void]}
     */
    const [activeJob    , setActiveJob    ] = useState();
    /**
     * Result of the last finished job, shown inline in that patch's row
     * (above the list when its name is unknown).
     *
     * @type {[{name: string?, status: string, task: string, success: boolean} | undefined, (any)=> void]}
     */
    const [lastJob      , setLastJob      ] = useState();

    const [page         , setPage         ] = useState(1);
    /**
     * The Refresh button is reading the lists again
     */
    const [refreshing   , setRefreshing   ] = useState(false);
    /**
     * The patch whose download links are open, by name
     *
     * @type {[string | undefined, (any)=> void]}
     */
    const [openLinks    , setOpenLinks    ] = useState();
    /**
     * The jobId last seen running, to notice its completion
     *
     * @type {import('react').MutableRefObject<number?>}
     */
    const followedJob = useRef(null);

    useEffect(()=>{
        (async () => {
            if (connected && currentConsts == undefined) {
                try {
                    const res = await request("getConstValues");

                    if (res.type == "getConstValues") {
                        setCurrentConsts(res.payload);
                    } else {
                        console.error(res.payload.message);
                    }
                } catch (error) {
                    console.error(error);
                }
            }

            if (connected && serverDB == undefined) {
                try {
                    const res = await request("getServerDB");

                    if (res.type == "getServerDB") {
                        setServerDB(res.payload);
                    } else {
                        console.error(res.payload.message);
                    }
                } catch (error) {
                    console.error(error);
                }
            }

            if (connected && patchData == undefined) {
                await getPatches();
            }
        })();
    // runs when the connection comes up, the guards make any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[connected]);

    useEffect(() => subscribeJobState(setJob), []);

    useEffect(() => {
        if (job.running) {
            if (!isPatchJob(job.type)) {
                return;
            }

            followedJob.current = job.jobId;

            setActiveJob({
                name: job.name,
                type: job.type,
                progress: job.progress,
                status: job.status,
                task: job.task || "Starting..."
            });

            return;
        }

        if (followedJob.current == null || followedJob.current !== job.jobId) {
            return;
        }
        // the followed job just completed
        followedJob.current = null;

        setLastJob({ name: job.name, task: job.task, status: job.status, success: !!job.success });

        setActiveJob();

        if (job.success) {
            setNeedsRestart(true);
        }

        getServerDB();
    }, [job, setNeedsRestart]);

    /**
     * Readable patch name, underscores become spaces.
     *
     * @param {string} name Patch name
     */
    function displayName(name) {
        return name.split("_")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    };

    /**
     * Compares if the current >= target
     *
     * @param {string} current Current version string
     * @param {string} target Required version string
     * @returns {boolean}
     */
    function versionMet(current, target) {
        const cr = current.split('.').map(Number);

        const tr = target.split('.').map(Number);

        const len = Math.max(cr.length, tr.length);

        for (let i = 0; i < len; i++) {
            const cra = cr[i] || 0;

            const trb = tr[i] || 0;

            if (cra > trb) return true;

            if (cra < trb) return false;
        }
        return true;
    };

    /**
     * Finds the installed entry for a patch name
     *
     * @param {string} name Patch name
     */
    function getInstalled(name) {
        return serverDB && serverDB.patches.find(self => self.name == name);
    };

    /**
     * Checks requirements, conflicts, server version and asset packages
     * before a patch can be installed.
     *
     * @param {import('./services/socket.js').RequestMap["getPatches"]["response"]["payload"][0]} patch
     * @returns {string[]} list of blocking issues (empty = install ok)
     */
    function getInstallIssues(patch) {
        const issues = [];

        if (currentConsts == undefined || serverDB == undefined) {
            return issues;
        }

        if (!versionMet(currentConsts.SERVER_VERSION, patch.min_server_version)) {
            issues.push(`Requires server v${patch.min_server_version} (running v${currentConsts.SERVER_VERSION}).`);
        }

        const assets = serverDB.assets[patch.game_version];

        if (assets.Android == undefined && assets.iOS == undefined) {
            issues.push(`No ${patch.game_version} asset package installed.`);
        }

        for (let i = 0; i < patch.requires.length; i++) {
            const req = patch.requires[i];

            const installed = getInstalled(req.name);

            if (installed == undefined) {
                issues.push(`Requires patch ${displayName(req.name)} v${req.patch_version}.`);
            } else if (!versionMet(installed.patch_version, req.patch_version)) {
                issues.push(`Requires patch ${displayName(req.name)} v${req.patch_version} (installed v${installed.patch_version}).`);
            }
        }

        // a conflict entry applies to its listed patch_version and above
        for (let i = 0; i < patch.conflicts.length; i++) {
            const conflict = patch.conflicts[i];

            const installed = getInstalled(conflict.name);

            if (installed != undefined && versionMet(installed.patch_version, conflict.patch_version)) {
                issues.push(`Conflicts with installed patch ${displayName(conflict.name)} v${installed.patch_version}.`);
            }
        }
        // installed patches can also list this patch (at this version) as a conflict
        for (let i = 0; i < serverDB.patches.length; i++) {
            const installed = serverDB.patches[i];

            if (installed.name == patch.name) {
                continue;
            }

            const conflict = installed.conflicts.find(self => self.name == patch.name);

            if (conflict != undefined && versionMet(patch.patch_version, conflict.patch_version)) {
                issues.push(`Installed patch ${displayName(installed.name)} conflicts with this patch.`);
            }
        }

        return issues;
    };

    /**
     * Blocks uninstalling a patch other installed patches still require.
     *
     * @param {import('./services/socket.js').RequestMap["getPatches"]["response"]["payload"][0]} patch
     * @returns {string[]} list of blocking issues (empty = uninstall ok)
     */
    function getUninstallIssues(patch) {
        const issues = [];

        if (serverDB == undefined) {
            return issues;
        }

        for (let i = 0; i < serverDB.patches.length; i++) {
            const installed = serverDB.patches[i];

            if (installed.name != patch.name &&
                installed.requires.findIndex(self => self.name == patch.name) != -1
            ) {
                issues.push(`Installed patch ${displayName(installed.name)} requires this patch.`);
            }
        }

        return issues;
    };

    /**
     * Reads the online patch list
     */
    async function getPatches(){
        try {
            const res = await request("getPatches");

            if (res.type == "getPatches") {
                setPatchData(res.payload);

                setPatchError();
            } else {
                setPatchError(res.payload.message || "The online patch list could not be reached. Installed patches keep working; installing or updating one needs an internet connection.");
            }
        } catch (error) {
            console.error(error);
        }
    };

    /**
     * The Refresh button: the online patch list and what this server has installed, read again
     */
    async function refresh(){
        if (refreshing || !connected) {
            return;
        }

        setRefreshing(true);

        await getPatches();

        await getServerDB();

        setRefreshing(false);
    };

    async function getServerDB(){
        try {
            const res = await request("getServerDB");

            if (res.type == "getServerDB") {
                setServerDB(res.payload);
            } else {
                console.error(res.payload.message);
            }
        } catch (error) {
            console.error(error);
        }
    };

    /**
     * Runs an install or uninstall job for a patch. Progress is shown
     * inline in the patch's actions cell.
     *
     * @param {import('./services/socket.js').RequestMap["getPatches"]["response"]["payload"][0]} patch
     * @param {"installPatch" | "uninstallPatch"} type
     */
    async function startJob(patch, type) {
        if (job.running || activeJob != undefined) {
            return;
        }

        try {
            const message = type == "installPatch" ? `Are you sure you want to install ${displayName(patch.name)} v${patch.patch_version}?` : `Are you sure you want to uninstall ${displayName(patch.name)}?`;

            const run = confirm(message);

            if(!run){
                return;
            }

            setLastJob();

            const payload = type == "installPatch" ? { patch: patch.name, deleteAfter: deleteAfter } : { patch: patch.name };

            const res = await request(type, payload);

            if (res.type == "error") {
                console.error(res.payload.message);

                setLastJob({ name: patch.name, status: res.payload.message, success: false, task: "" });

                return;
            }

            setActiveJob({ name: patch.name, type: type, progress: 0, status: res.payload.status, task: "Starting..." });

            trackJob(res.payload.jobId, type, res.payload.status, patch.name);
        } catch (error) {
            console.error(error);
        }
    };

    /**
     * The progress block of a running job
     *
     * @param {{type: string?, progress: number, status: string, task: string}} shown
     */
    function jobBlock(shown) {
        return (
            <div className="patches-job">
                <div className="">{shown.task}</div>
                <progress style={{width:"100%"}} value={shown.progress} max={100}>{`${shown.progress}%`}</progress>
                <div className="sub-header">{shown.status}</div>
            </div>
        );
    };

    /**
     * @param {import('./services/socket.js').RequestMap["getPatches"]["response"]["payload"][0]} patch
     */
    function actionsCell(patch) {
        if (activeJob != undefined && activeJob.name == patch.name) {
            return jobBlock(activeJob);
        }

        const installed = getInstalled(patch.name);

        const hasUpdate = installed != undefined &&
                          installed.patch_version != patch.patch_version &&
                          versionMet(patch.patch_version, installed.patch_version);

        const busy = job.running || activeJob != undefined;

        const busyReason = activeJob != undefined ? "Another patch job is running." : `${jobLabel(job.type)} is running on the server.`;

        const buttons = [];

        if (installed == undefined || hasUpdate) {
            const issues = busy ? [busyReason] : getInstallIssues(patch);

            const label = hasUpdate ? "Update" : "Install";

            if (issues.length == 0) {
                buttons.push(
                    <div key={label} title={`${label} patch`} className="general-btn patches-btn" onClick={() => startJob(patch, "installPatch")}>
                        {label}
                    </div>
                );
            } else {
                buttons.push(
                    <div key={label} title={issues.join("\n")} className="general-btn-inactive patches-btn">
                        {label} 🚫
                    </div>
                );
            }
        }

        if (installed != undefined) {
            const issues = busy ? [busyReason] : getUninstallIssues(patch);

            if (issues.length == 0) {
                buttons.push(
                    <div key="uninstall" title="Uninstall patch" className="general-btn patches-btn" onClick={() => startJob(patch, "uninstallPatch")}>
                        Uninstall
                    </div>
                );
            } else {
                buttons.push(
                    <div key="uninstall" title={issues.join("\n")} className="general-btn-inactive patches-btn">
                        Uninstall 🚫
                    </div>
                );
            }
        }

        return (
            <>
                {buttons}
                {lastJob == undefined || lastJob.name != patch.name ? "" :
                    <div className={`patches-job-result ${lastJob.success ? "color-green" : "color-red"}`}>{lastJob.status}</div>
                }
            </>
        );
    };

    /**
     * @param {import('./services/socket.js').RequestMap["getPatches"]["response"]["payload"][0]} patch
     */
    function statusCell(patch) {
        const installed = getInstalled(patch.name);

        if (installed == undefined) {
            return <span className="sub-header">Not installed</span>;
        }

        if (installed.patch_version != patch.patch_version &&
            versionMet(patch.patch_version, installed.patch_version)
        ) {
            return <span className="color-yellow" title={`Installed v${installed.patch_version}, update v${patch.patch_version} available`}>{`⚠︎ v${installed.patch_version} → v${patch.patch_version}`}</span>;
        }

        return <span className="color-green" title="Patch is up to date">{`✓ v${installed.patch_version}`}</span>;
    };

    const totalPages = patchData == undefined ? 1 : Math.max(1, Math.ceil(patchData.length / PAGE_SIZE));

    const safePage = Math.min(page, totalPages);

    const pagePatches = patchData == undefined ? [] : patchData.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    const patchesList = (
        <div className="patches-list">
            {pagePatches.map((patch, index) => {
                const installed = getInstalled(patch.name);

                const hasUpdate = installed != undefined &&
                                  installed.patch_version != patch.patch_version &&
                                  versionMet(patch.patch_version, installed.patch_version);
                // only surface validation info when something actually blocks an action
                const warnings = [
                    ...(installed == undefined || hasUpdate ? getInstallIssues(patch) : []),
                    ...(installed != undefined ? getUninstallIssues(patch) : [])
                ];

                return (
                    <div key={patch.name || index} className="card">
                        <div className="patches-card-info">
                            <div className="card-name">{patch.game_version == "GL" ? "🌎" : <span title="Japanese" className="jpFlag miniFlag" />}{" "}{displayName(patch.name) + " - v" + patch.patch_version}</div>
                            <Markdown className="card-notes sub-header" text={patch.desc} />
                            <div className="patches-links-toggle">
                                <span className="clicky hyperlink" onClick={() => setOpenLinks(openLinks == patch.name ? undefined : patch.name)}>
                                    {openLinks == patch.name ? "Hide download links" : "Download links"}
                                </span>
                            </div>
                            {openLinks != patch.name ? "" :
                                <div className="patches-links">
                                    <div className="sub-header">
                                        Save every part into the server&apos;s <span className="color-yellow">/patches</span> folder, then Install: the parts found there are not downloaded again.
                                    </div>
                                    {patch.files.map(file => (
                                        <div key={file.name} className="patches-link-row">
                                            <span className="patches-file-name">{file.name}</span>
                                            {(file.links || []).length == 0 ?
                                                <span className="sub-header">no link</span>
                                                :
                                                file.links.map(link => (
                                                    <a key={link.url} className="clicky hyperlink" href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a>
                                                ))
                                            }
                                        </div>
                                    ))}
                                </div>
                            }
                            {warnings.map(warning => (
                                <div key={warning} className="patches-warning color-yellow">⚠︎ {warning}</div>
                            ))}
                        </div>
                        <div>{statusCell(patch)}</div>
                        <div className="patches-card-actions">
                            {actionsCell(patch)}
                        </div>
                    </div>
                );
            })}
        </div>
    );

    const pagination = (
        <div className="patches-pagination">
            <div className={`general-btn${safePage <= 1 ? "-inactive" : ""} patches-btn`} onClick={() => safePage > 1 && setPage(safePage - 1)}>
                ◀ Prev
            </div>
            <span className="patches-page-info">
                {`Page ${safePage} of ${totalPages}`}
                <span className="sub-header">{patchData == undefined ? "" : ` (${patchData.length} patch${patchData.length == 1 ? "" : "es"})`}</span>
            </span>
            <div className={`general-btn${safePage >= totalPages ? "-inactive" : ""} patches-btn`} onClick={() => safePage < totalPages && setPage(safePage + 1)}>
                Next ▶
            </div>
        </div>
    );

    /**
     * Whether a patch has its card on the page of the list being shown
     *
     * @param {string?} name
     */
    const hasCard = (name) => serverDB != undefined && currentConsts != undefined && pagePatches.some(patch => patch.name == name);

    /**
     * A job with no card to show it in (its patch is on another page of the list, or the list could not be read), or
     * one of another kind, is reported above the list
     */
    const otherJob = activeJob != undefined && !hasCard(activeJob.name) ?
        <div className="card patches-other-job">
            <div className="patches-card-info">
                <div className="card-name">{`${jobLabel(activeJob.type)} in progress${activeJob.name == null ? "" : `: ${displayName(activeJob.name)}`}`}</div>
            </div>
            <div className="patches-card-actions">
                {jobBlock(activeJob)}
            </div>
        </div>
        : job.running && !isPatchJob(job.type) ?
        <div style={{fontSize: ".8rem"}} className="color-yellow">
            {`⚠️ ${jobLabel(job.type)} is running on the server. Wait for it to finish before starting a patch job.`}
        </div>
        : lastJob != undefined && !hasCard(lastJob.name) ?
        <div style={{fontSize: ".8rem"}} className={lastJob.success ? "color-green" : "color-red"}>
            {`${lastJob.task} ${lastJob.status}`}
        </div>
        : "";

    return (
        <div className='main-holder'>
            <h3>
                Patches
                <div className='sub-header'>
                    Patches Management.
                </div>
            </h3>
            <div>General Info:</div>
            <hr/>
            <div style={{fontSize: "0.8rem"}}>
                <ul style={{paddingInlineStart:"1.5rem", marginBlockEnd: "0rem"}}>
                    <li><span style={{color: "#ff5656"}}>The default patch for the game region is required to play.</span></li>
                    <li>Patches can only be installed when all requirements are met:
                        <ul style={{paddingInlineStart:"1rem"}}>
                            <li>The server software version must meet the patch&apos;s minimum version.</li>
                            <li>An asset package for the patch&apos;s region must be installed.</li>
                            <li>All required patches must be installed first.</li>
                            <li>No conflicting patch can be installed.</li>
                        </ul>
                    </li>
                    <li>Blocked actions show a 🚫 icon, hover over them to see the reason.</li>
                    <li>There is an option to keep the downloaded zip files or <span className="color-yellow">delete after</span> install (if you wish to back them up).</li>
                </ul>
            </div>
            <div style={{marginTop: "10px"}} className="clients-header">
                Patches:
                <div className={`general-btn${refreshing || !connected ? "-inactive" : ""} clients-btn`} onClick={refresh}>
                    {refreshing ? "Refreshing..." : "Refresh"}
                </div>
            </div>
            <hr/>
            {otherJob}
            {patchError == undefined ? "" :
                <div style={{fontSize: ".8rem"}} className="color-yellow">
                    {`⚠️ ${patchError}`}
                </div>
            }
            {(patchData == undefined || serverDB == undefined || currentConsts == undefined) ? "" :
                <>
                    <div className="patches-options" title="Deletes downloaded zip files after install">
                        <input
                            type="checkbox"
                            name="deleteAfter"
                            id="deleteAfter"
                            checked={deleteAfter}
                            onChange={() => setDeleteAfter((prevValue)=>!prevValue)}
                        />
                        <label htmlFor="deleteAfter">
                            &nbsp;Delete downloaded zip files after install?
                        </label>
                    </div>
                    {patchesList}
                    {pagination}
                </>
            }
        </div>
    )
}
