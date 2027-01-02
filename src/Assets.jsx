import { useState, useRef, useEffect } from "react";
import { subscribeJobState, trackJob, request } from "./services/socket.js";
import { PageHeader, GeneralInfo } from "./components/Page.jsx";
import "./css/Cards.css";
import "./css/Clients.css";
import "./css/Patches.css";
import "./css/Assets.css";

/**
 * The job types this page follows
 */
const ASSET_JOBS = ["installAsset", "uninstallAsset"];

/**
 * The asset packages there are, one card each
 */
const PACKAGES = [
    { version: "GL", os: "Android" },
    { version: "GL", os: "iOS" },
    { version: "JP", os: "Android" },
    { version: "JP", os: "iOS" }
];

/**
 * An asset job, or one of unknown kind (started by another tab), is shown on this page
 *
 * @param {string?} type
 */
function isAssetJob(type) {
    return type == null || ASSET_JOBS.includes(type);
};

/**
 * Readable name of a job type
 *
 * @param {string?} type
 */
function jobLabel(type) {
    switch (type) {
        case "installAsset":
            return "Asset package install";
        case "uninstallAsset":
            return "Asset package uninstall";
        case "installPatch":
            return "Patch install";
        case "uninstallPatch":
            return "Patch uninstall";
        case "downloadServerUpdate":
            return "The server update download";
        default:
            return "Server job";
    }
};

/**
 * The download folders by package ("GL_Android"), out of the server's list: a line naming a package, then its links.
 *
 * @param {{string: boolean, link: boolean, text: string}[]} lines
 * @returns {{[name: string]: {title: string, url: string}[]}}
 */
function packageLinks(lines) {
    const found = {};

    let name = "";

    for (const line of lines) {
        if (!line.link) {
            const match = /^(GL|JP) (Android|iOS) /.exec(line.text);

            name = match ? `${match[1]}_${match[2]}` : "";
        } else if (name != "") {
            found[name] = found[name] || [];

            found[name].push({ title: line.text.includes("mega.nz") ? "Mega" : "Google Drive", url: line.text });
        }
    }

    return found;
};

/**
 * Assets page: a card for each asset package, which installs or uninstalls it and shows its job while it runs.
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Assets({ connected, setNeedsRestart }) {
    /**
     * @type {[import('./services/socket.js').RequestMap["getServerDB"]["response"]["payload"], (any)=> void]}
     */
    const [serverDB     , setServerDB     ] = useState();
    /**
     * The download folders by package, read the first time they are asked for
     *
     * @type {[{[name: string]: {title: string, url: string}[]} | undefined, (any)=> void]}
     */
    const [links        , setLinks        ] = useState();
    /**
     * Set when the download links could not be read (offline, or the gateway blocked)
     */
    const [linksOffline , setLinksOffline ] = useState(false);
    /**
     * The package whose download links are shown
     *
     * @type {[string | undefined, (any)=> void]}
     */
    const [openLinks    , setOpenLinks    ] = useState();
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
     * The asset job being followed
     *
     * @type {[{name: string?, type: string?, progress: number, status: string, task: string} | undefined, (any)=> void]}
     */
    const [activeJob    , setActiveJob    ] = useState();
    /**
     * How the last one ended
     *
     * @type {[{name: string?, status: string, success: boolean} | undefined, (any)=> void]}
     */
    const [lastJob      , setLastJob      ] = useState();
    /**
     * The jobId last seen running, to notice its completion
     *
     * @type {import('react').MutableRefObject<number?>}
     */
    const followedJob = useRef(null);

    useEffect(() => {
        if (connected && serverDB == undefined) {
            getServerDB();
        }
    // runs when the connection comes up, the guard makes any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [connected]);

    useEffect(() => subscribeJobState(setJob), []);

    useEffect(() => {
        if (job.running) {
            if (!isAssetJob(job.type)) {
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

        setLastJob({ name: job.name, status: job.status, success: !!job.success });

        setActiveJob();

        if (job.success) {
            setNeedsRestart(true);
        }

        getServerDB();
    }, [job, setNeedsRestart]);

    async function getServerDB() {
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
     * Shows or hides a package's download links.
     *
     * @param {string} name
     */
    async function toggleLinks(name) {
        if (openLinks == name) {
            setOpenLinks();

            return;
        }

        setOpenLinks(name);

        if (links != undefined) {
            return;
        }

        setLinksOffline(false);

        try {
            const res = await request("displayURLs");

            if (res.type != "error" && res.payload.success) {
                setLinks(packageLinks(res.payload.data));
            } else {
                setLinksOffline(true);
            }
        } catch (error) {
            console.error(error);

            setLinksOffline(true);
        }
    };

    /**
     * @param {{version: string, os: string}} pack
     * @param {"installAsset" | "uninstallAsset"} type
     */
    async function startJob(pack, type) {
        if (job.running || activeJob != undefined) {
            return;
        }

        const name = `${pack.version}_${pack.os}`;

        try {
            if (!confirm(`Are you sure you want to ${type == "installAsset" ? "install" : "uninstall"} the ${pack.version} ${pack.os} asset package?`)) {
                return;
            }

            setLastJob();

            const res = await request(type, { version: pack.version, os: pack.os, deleteAfter: deleteAfter });

            if (res.type == "error") {
                console.error(res.payload.message);

                setLastJob({ name: name, status: res.payload.message, success: false });

                return;
            }

            setActiveJob({ name: name, type: type, progress: 0, status: res.payload.status, task: "Starting..." });

            trackJob(res.payload.jobId, type, res.payload.status, name);
        } catch (error) {
            console.error(error);
        }
    };

    /**
     * The progress block of a running job
     *
     * @param {{progress: number, status: string, task: string}} shown
     */
    function jobBlock(shown) {
        return (
            <div className="patches-job">
                <div>{shown.task}</div>
                <progress style={{width:"100%"}} value={shown.progress} max={100}>{`${shown.progress}%`}</progress>
                <div className="sub-header assets-job-status">{shown.status}</div>
            </div>
        );
    };

    /**
     * @param {string} name
     */
    function linksBlock(name) {
        if (linksOffline) {
            return (
                <div className="color-yellow">
                    ⚠️ The download links could not be reached. They need an internet connection, as installing an asset package does; anything already installed works without one.
                </div>
            );
        }

        if (links == undefined) {
            return <div className="sub-header">Reading the links...</div>;
        }

        return (
            <>
                <div className="sub-header">
                    Save every part into the server&apos;s <span className="color-yellow">/assets</span> folder, then Install: the parts found there are not downloaded again.
                </div>
                <div className="patches-link-row">
                    {(links[name] || []).length == 0 ?
                        <span className="sub-header">no link</span>
                        :
                        links[name].map(link => (
                            <a key={link.url} className="clicky hyperlink" href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a>
                        ))
                    }
                </div>
            </>
        );
    };

    /**
     * @param {{version: string, os: string}} pack
     */
    function packageCard(pack) {
        const name = `${pack.version}_${pack.os}`;

        const installed = serverDB.assets[pack.version][pack.os] != undefined;

        const type = installed ? "uninstallAsset" : "installAsset";

        const label = installed ? "Uninstall" : "Install";

        const busy = job.running || activeJob != undefined;

        return (
            <div key={name} className="card">
                <div className="card-name assets-name">
                    {pack.version == "GL" ? <span title="Global">🌎</span> : <span title="Japanese" className="jpFlag miniFlag" />}
                    <span title={pack.os} className={`clients-os ${pack.os == "iOS" ? "ios" : "android"}`} />
                    {`${pack.version} ${pack.os}`}
                </div>
                <div className="patches-links-toggle">
                    <span className="clicky hyperlink" onClick={() => toggleLinks(name)}>
                        {openLinks == name ? "Hide download links" : "Download links"}
                    </span>
                </div>
                {openLinks != name ? "" : <div className="patches-links">{linksBlock(name)}</div>}
                <div>{installed ? <span className="color-green">✓ Installed</span> : <span className="sub-header">Not installed</span>}</div>
                <div className="patches-card-actions">
                    {activeJob != undefined && activeJob.name == name ?
                        jobBlock(activeJob)
                        :
                        <>
                            <div
                                title={busy ? `${jobLabel(activeJob != undefined ? activeJob.type : job.type)} is running on the server.` : `${label} asset package`}
                                className={`general-btn${busy ? "-inactive" : ""} patches-btn`}
                                onClick={() => startJob(pack, type)}
                            >
                                {busy ? `${label} 🚫` : label}
                            </div>
                            {lastJob == undefined || lastJob.name != name ? "" :
                                <div className={`patches-job-result ${lastJob.success ? "color-green" : "color-red"}`}>{lastJob.status}</div>
                            }
                        </>
                    }
                </div>
            </div>
        );
    };

    return (
        <div className='main-holder'>
            <PageHeader title="Assets" sub="Asset package management." />
            <GeneralInfo>
                <li><span style={{color: "#ff5656"}}>The asset package for your game region and device is required to play.</span></li>
                <li><span className="color-green">Each package needs around 20 GB of free space once installed.</span></li>
                <li>The server downloads a package by itself: about 7 GB, in 500 MB parts. You can also download the parts yourself, from the package&apos;s Download links.</li>
                <li>The parts are joined into one zip and unpacked, which needs another 9 GB while it installs.</li>
                <li>There is an option to keep that zip file or <span className="color-yellow">delete after</span> install (if you wish to back it up). Deleting it frees around 7 GB.</li>
                <li>Packages can be installed or uninstalled at any time.</li>
            </GeneralInfo>
            {!job.running || isAssetJob(job.type) ? "" :
                <div style={{fontSize: ".8rem"}} className="color-yellow">
                    {`⚠️ ${jobLabel(job.type)} is running on the server. Wait for it to finish before starting an asset job.`}
                </div>
            }
            {serverDB == undefined ? "" :
                <>
                    <div className="patches-options" title="Deletes the downloaded zip file after install">
                        <input
                            type="checkbox"
                            name="deleteAfter"
                            id="deleteAfter"
                            checked={deleteAfter}
                            disabled={job.running}
                            onChange={() => setDeleteAfter((prevValue)=>!prevValue)}
                        />
                        <label htmlFor="deleteAfter">
                            &nbsp;Delete the downloaded zip file after install?
                        </label>
                    </div>
                    <div className="assets-list">
                        {PACKAGES.map(packageCard)}
                    </div>
                </>
            }
        </div>
    )
}
