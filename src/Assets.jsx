import { useState, useRef, useEffect } from "react";
import { subscribeJobState, trackJob, request } from "./services/socket.js";
import './css/Assets.css';

/**
 * The job types this page follows
 */
const ASSET_JOBS = ["installAsset", "uninstallAsset"];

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
        case "downloadServerUpdate":
            return "The server update download";
        default:
            return "Server job";
    }
};

/**
 * Assets page
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Assets({connected, setNeedsRestart}){
    /**
     * @type {[import('./services/socket.js').RequestMap["getServerDB"]["response"]["payload"], (any)=> void]}
     */
    const [serverDB       , setServerDB        ] = useState();
    /**
     * @type {[{ string: boolean, link: boolean, text: string}[], (any)=> void]}
     */
    const [packageInfo    , setPackageInfo     ] = useState();
    /**
     * Set when the download links could not be read (offline, or the gateway blocked)
     */
    const [packageOffline , setPackageOffline  ] = useState(false);

    const [selectedPackage, setSelectedPackage ] = useState();
    /**
     * @type {["installAsset" | "uninstallAsset", (any)=> void]}
     */
    const [runType        , setRunType         ] = useState();
    /**
     * @type {[boolean, (any)=> void]}
     */
    const [deleteAfter    , setDeleteAfter     ] = useState(false);
    /**
     * The server's job slot, see `subscribeJobState`
     *
     * @type {[import('./services/socket.js').JobState, (any)=> void]}
     */
    const [job            , setJob             ] = useState({ running: false, jobId: null, type: null, task: "", status: "", progress: 0, success: undefined });

    const [finishedRunning, setFinishedRunning ] = useState(true);

    const [progress       , setProgress        ] = useState(0);

    const [status         , setStatus          ] = useState("Awaiting status.");

    const [task           , setTask            ] = useState("Awaiting task.");
    /**
     * The jobId of a job this tab did not start but shows (a reload mid install, or another tab's job)
     *
     * @type {[number | undefined, (any)=> void]}
     */
    const [foreignJob     , setForeignJob      ] = useState();
    /**
     * Packages of the jobs this tab started, by jobId
     *
     * @type {import('react').MutableRefObject<Map<number, string>>}
     */
    const ownJobs = useRef(new Map());
    /**
     * The jobId last seen running, to notice its completion
     *
     * @type {import('react').MutableRefObject<number?>}
     */
    const followedJob = useRef(null);

    useEffect(()=>{
        (async () => {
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
        })();
    // runs when the connection comes up, the guard makes any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[connected]);

    useEffect(() => subscribeJobState(setJob), []);

    useEffect(() => {
        if (job.running) {
            if (!isAssetJob(job.type)) {
                return;
            }

            followedJob.current = job.jobId;

            if (!ownJobs.current.has(job.jobId)) {
                setForeignJob(job.jobId);
            }

            setFinishedRunning(false);

            setProgress(job.progress);

            setStatus(job.status || "Awaiting status.");

            setTask(job.task || "Awaiting task.");

            return;
        }

        if (followedJob.current == null || followedJob.current !== job.jobId) {
            return;
        }
        // the followed job just completed
        followedJob.current = null;

        setProgress(job.success ? 100 : 0);

        setStatus(job.status);

        setTask(job.task);

        if (job.success) {
            setNeedsRestart(true);
        } else {
            setFinishedRunning(true);
        }

        getServerDB();
    }, [job, setNeedsRestart]);

    async function getPackageInfo() {
        if(packageInfo == undefined){
            const res = await request("displayURLs");

            if (res.type == "error") {
                console.error(res.payload.message);
            } else {
                if(res.payload.success){
                    setPackageInfo(res.payload.data);

                    setPackageOffline(false);
                } else {
                    setPackageOffline(true);
                }
            }
        } else {
            setPackageInfo();
        }
    };

    function prepUninstall(e){
        if (job.running) {
            return;
        }

        setForeignJob();

        setFinishedRunning(true);

        setStatus("Awaiting status.");

        setTask("Awaiting task.");

        setRunType("uninstallAsset");

        setSelectedPackage(e.target.dataset.value);
    };

    function prepInstall(e){
        if (job.running) {
            return;
        }

        setForeignJob();

        setFinishedRunning(true);

        setStatus("Awaiting status.");

        setTask("Awaiting task.");

        setRunType("installAsset");

        setSelectedPackage(e.target.dataset.value);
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

    async function startProcess() {
        if(job.running || !finishedRunning || selectedPackage == undefined){
            return;
        }

        try {
            const version = selectedPackage.split("_")[0];

            const os = selectedPackage.split("_")[1];

            const message = runType == "installAsset" ? `Are you sure you want to install the ${version} ${os} asset package?` : `Are you sure you want to uninstall the ${version} ${os} asset package?`;

            const run = confirm(message);

            if(!run){
                return;
            }

            const res = await request(runType,
                {
                    version: version,
                    os: os,
                    deleteAfter: deleteAfter
                }
            );

            if (res.type == "error") {
                console.error(res.payload.message);

                setStatus(res.payload.message);

                return;
            }

            ownJobs.current.set(res.payload.jobId, selectedPackage);

            setStatus(res.payload.status);

            setFinishedRunning(false);

            trackJob(res.payload.jobId, runType, res.payload.status);
        } catch (error) {
            console.error(error);
        }
    }

    /**
     * The package the shown job belongs to, when this tab started it
     */
    const jobPackage = job.jobId == null ? undefined : ownJobs.current.get(job.jobId);
    /**
     * A job this tab did not start is shown without its package, until a new package is picked
     */
    const resumed = foreignJob != undefined && foreignJob === job.jobId && jobPackage == undefined;

    const otherJobRunning = job.running && !isAssetJob(job.type);

    const shownPackage = resumed ? undefined : (jobPackage || selectedPackage);

    const shownType = resumed ? job.type : (jobPackage != undefined ? job.type : runType);

    const showJobTable = shownPackage != undefined || resumed;

    return (
        <div className='main-holder'>
            <h3>
                Assets
                <div className='sub-header'>
                    Asset Management.
                </div>
            </h3>
            <div>General Info:</div>
            <hr/>
            <div style={{fontSize: "0.8rem"}}>
                <ul style={{paddingInlineStart:"1.5rem", marginBlockEnd: "0rem"}}>
                    <li><span className="color-green">A single asset package requires around 20gigs of free space.</span></li>
                    <li><span style={{color: "#ff5656"}}>The game region / device asset package is required to play.</span></li>
                    <li>Asset packages can be installed or uninstalled at anytime.</li>
                    <li>Each asset package comes zipped in 500mb chunks.
                        <ul style={{paddingInlineStart:"1rem"}}>
                            <li>Totaling around 7gigs fo space.</li>
                        </ul>
                    </li>
                    <li>There are two options for downloading the packages:
                        <ul style={{paddingInlineStart:"1rem"}}>
                            <li><u>Recommended:</u> Use this page and the server will download them automatically.</li>
                            <li><u>Alternative:</u> Download the parts manually to the <span className="color-yellow">/assets</span> folder from the locations <span onClick={getPackageInfo} className="clicky hyperlink">here</span>.</li>
                        </ul>
                    </li>
                    <li>Once downloaded in the <span className="color-yellow">/assets</span> folder, the server will merge the files together to unzip and install them.
                        <ul style={{paddingInlineStart:"1rem"}}>
                            <li>Requiring an additional 9gigs.</li>
                        </ul>
                    </li>
                    <li>There is an option to keep the final merged zip file or <span className="color-yellow">delete after</span> install (if you wish to back it up).
                        <ul style={{paddingInlineStart:"1rem"}}>
                            <li>This frees up around 7gigs of space.</li>
                        </ul>
                    </li>
                </ul>
                {!packageOffline || packageInfo != undefined ? "" :
                    <div style={{fontSize: ".8rem", marginTop: "5px"}} className="color-yellow">
                        ⚠️ The download links could not be reached. They need an internet connection, as installing an asset package does; anything already installed works without one.
                    </div>
                }
                {packageInfo == undefined ? "" :
                    <>
                        <br/>
                        <div style={{display: "inline-block", margin: "0px 10px 5px", padding: "10px", border: "2px solid #efefef"}}>
                            {packageInfo.map((self, index)=>{
                                if(self.link){
                                    return <div key={index}><a className="clicky hyperlink" href={self.text} target="_blank" rel="noopener noreferrer">{self.text}</a></div>
                                }
                                if(self.string){
                                    return <div key={index}>{self.text}</div>
                                }

                                return null;
                            })}
                        </div>
                    </>
                }
            </div>
            <div style={{marginTop: "10px"}}>Packages:</div>
            <hr/>
            {!otherJobRunning ? "" :
                <div style={{fontSize: ".8rem"}} className="color-yellow">
                    {`⚠️ ${jobLabel(job.type)} is running on the server. Wait for it to finish before starting an asset job.`}
                </div>
            }
            {serverDB == undefined ? "" :
                <table className="assets-table">
                    <thead>
                        <tr className="assets-table-header">
                            <th className="assets-th assets-border-bottom assets-border-right">Region</th>
                            <th className="assets-th assets-border-bottom assets-border-left assets-border-right">System</th>
                            <th className="assets-th assets-border-bottom assets-border-left assets-border-right">&nbsp;Install&nbsp;</th>
                            <th className="assets-th assets-border-bottom assets-border-left">Uninstall</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th className="assets-subborder-bottom assets-th assets-subborder-right"><span title="Global" className="glFlag" /></th>
                            <th className="assets-subborder-bottom assets-th assets-subborder-right assets-subborder-left"><div title={`GL Android`} style={{margin: "auto"}} className={`android ${serverDB.assets.GL.Android != undefined ? "make-green" : "make-red"}`}/></th>
                            <th title="Install asset package" style={{fontSize: "1.5rem"}} className="assets-subborder-bottom assets-th assets-subborder-right assets-subborder-left"><span data-value="GL_Android" className="clicky" onClick={(e)=> prepInstall(e)}>{serverDB.assets.GL.Android == undefined ? "📥" : ""}</span></th>
                            <th title="Uninstall asset package" style={{fontSize: "1.5rem"}} className="assets-subborder-bottom assets-th assets-subborder-left"><span data-value="GL_Android" className="clicky" onClick={(e)=> prepUninstall(e)}>{serverDB.assets.GL.Android != undefined ? "🗑️" : ""}</span></th>
                        </tr>
                    </tbody>
                    <tbody>
                        <tr>
                            <th className="assets-subborder-bottom assets-th assets-subborder-right"><span title="Global" className="glFlag" /></th>
                            <th className="assets-subborder-bottom assets-th assets-subborder-right assets-subborder-left"><div title={`GL iOS`} style={{margin: "auto"}} className={`ios ${serverDB.assets.GL.iOS != undefined ? "make-green"  :"make-red"}`}/></th>
                            <th title="Install asset package" style={{fontSize: "1.5rem"}} className="assets-subborder-bottom assets-th assets-subborder-right assets-subborder-left"><span data-value="GL_iOS" className="clicky" onClick={(e)=> prepInstall(e)}>{serverDB.assets.GL.iOS == undefined ? "📥" : ""}</span></th>
                            <th title="Uninstall asset package" style={{fontSize: "1.5rem"}} className="assets-subborder-bottom assets-th assets-subborder-left"><span data-value="GL_iOS" className="clicky" onClick={(e)=> prepUninstall(e)}>{serverDB.assets.GL.iOS != undefined ? "🗑️" : ""}</span></th>
                        </tr>
                    </tbody>
                    <tbody>
                        <tr>
                            <th className="assets-subborder-bottom assets-th assets-subborder-right"><span title="Japanese" className="jpFlag" /></th>
                            <th className="assets-subborder-bottom assets-th assets-subborder-left assets-subborder-right"><div title={`JP Android`} style={{margin: "auto"}} className={`android ${serverDB.assets.JP.Android != undefined ? "make-green"  :"make-red"}`}/></th>
                            <th title="Install asset package" style={{fontSize: "1.5rem"}} className="assets-subborder-bottom assets-th assets-subborder-left assets-subborder-right"><span data-value="JP_Android" className="clicky" onClick={(e)=> prepInstall(e)}>{serverDB.assets.JP.Android == undefined ? "📥" : ""}</span></th>
                            <th title="Uninstall asset package" style={{fontSize: "1.5rem"}} className="assets-subborder-bottom assets-th assets-subborder-left"><span data-value="JP_Android" className="clicky" onClick={(e)=> prepUninstall(e)}>{serverDB.assets.JP.Android != undefined ? "🗑️" : ""}</span></th>
                        </tr>
                    </tbody>
                    <tbody>
                        <tr>
                            <th className="assets-th assets-subborder-right"><span title="Japanese" className="jpFlag" /></th>
                            <th className="assets-th assets-subborder-right assets-subborder-left"><div title={`JP iOS`} style={{margin: "auto"}} className={`ios ${serverDB.assets.JP.iOS != undefined ? "make-green"  :"make-red"}`}/></th>
                            <th title="Install asset package" style={{fontSize: "1.5rem"}} className="assets-th assets-subborder-right assets-subborder-left"><span data-value="JP_iOS" className="clicky" onClick={(e)=> prepInstall(e)}>{serverDB.assets.JP.iOS == undefined ? "📥" : ""}</span></th>
                            <th title="Uninstall asset package" style={{fontSize: "1.5rem"}} className="assets-th assets-subborder-left"><span data-value="JP_iOS" className="clicky" onClick={(e)=> prepUninstall(e)}>{serverDB.assets.JP.iOS != undefined ? "🗑️" : ""}</span></th>
                        </tr>
                    </tbody>
                </table>
            }
            {!showJobTable ? "" :
                <table className="assets-table">
                    <thead>
                        <tr className="assets-table-subheader assets-border-bottom">
                            <th>{resumed ? (job.running ? "Running:" : "Finished:") : "Package:"}</th>
                            {shownPackage == undefined ?
                                <th colSpan={3} title="A job this tab did not start, followed from the server">{jobLabel(shownType)}</th>
                                :
                                <>
                                    <th>{shownPackage.split("_")[0] == "GL" ? <span title="Global" className="glFlag" /> : <span title="Japanese" className="jpFlag" />}</th>
                                    <th><div className={shownPackage.split("_")[1] == "Android" ? "android make-green" : "ios make-green"} style={{margin: "auto"}}/></th>
                                    {shownType != "installAsset" ? "" :
                                        <th style={{display: "flex"}} title="Deletes downloaded zip file after install">
                                            <div style={{fontSize: ".8rem"}}>Delete zip<br/>after?</div>
                                            <input
                                                type="checkbox"
                                                name="deleteAfter"
                                                title="Deletes downloaded zip file after install"
                                                checked={deleteAfter}
                                                disabled={job.running}
                                                onChange={() => setDeleteAfter((prevValue)=>!prevValue)}
                                            />
                                        </th>
                                    }
                                    <th><div onClick={startProcess} className={`general-btn${(finishedRunning != true || job.running) ? "-inactive" : ""}`}>{shownType == "installAsset" ? "Install" : "Uninstall"}</div></th>
                                </>
                            }
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th style={{textAlign: "left", paddingLeft: "5px", paddingRight: "5px", overflowY: "auto", display:"block"}} className="assets-subborder-bottom" colSpan={5}>{task}</th>
                        </tr>
                    </tbody>
                    <tbody>
                        <tr>
                            <th className="assets-subborder-bottom" colSpan={5} style={{overflowY: "auto", minHeight: "1rem", display:"block"}}>
                                <progress style={{width: "95%"}} value={progress} max={100}>{`${progress}%`}</progress>
                            </th>
                        </tr>
                    </tbody>
                    <tbody>
                        <tr style={{overflowWrap: "break-word", hyphens: "manual"}}>
                            <th className="color-yellow" colSpan={5} style={{fontSize: ".8rem", paddingLeft: "5px", paddingRight: "5px", overflowY: "auto", textAlign: "left", minHeight: "2rem", display:"block"}}>{status}</th>
                        </tr>
                    </tbody>
                </table>
            }
        </div>
    )
}
