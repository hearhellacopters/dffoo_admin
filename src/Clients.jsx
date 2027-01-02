import { useState, useEffect } from "react";
import { request } from "./services/socket.js";
import Markdown from "./components/Markdown.jsx";
import { PageHeader, GeneralInfo } from "./components/Page.jsx";
import "./css/Cards.css";
import "./css/Clients.css";

/**
 * The order the version groups are shown in, the running one moved first
 */
const VERSIONS = ["GL", "JP"];

/**
 * A size in bytes as MB
 *
 * @param {number} size
 */
function sizeText(size) {
    return size > 0 ? `${(size / 1048576).toFixed(1)} MB` : "";
};

/**
 * Lines of notes as markdown, a label line ("Update 9 - 2026-12-29:") as a heading of the given depth
 *
 * @param {string[]} lines
 * @param {string} mark
 * @returns {string}
 */
function headings(lines, mark) {
    return lines.map(line => /^[^\s\-*#>].*:$/.test(line) ? `${mark} ${line.slice(0, -1)}` : line).join("\n");
};

/**
 * A build's notes as the markdown the cards show, laid out as a patch's changelog. The list carries them as plain
 * text, one block an update, newest first: a label line ending in a colon ("Update 10 - 2026-12-31:") over its "- "
 * lines. The newest update shows under its heading and the older ones fold away under "Change history". Text with
 * other labels shows whole, each label a heading.
 *
 * @param {string} desc
 * @returns {string}
 */
function notesMarkdown(desc) {
    const update = /^Update \d+ - .*:$/;

    const lines = desc.trim().split(/\r?\n/).map(line => line.trim());

    const second = lines.findIndex((line, i) => i > 0 && update.test(line));

    if (!update.test(lines[0]) || second < 0) {
        return headings(lines, update.test(lines[0]) ? "###" : "####");
    }

    return `${headings(lines.slice(0, second), "###")}\n<details>\n<summary>Change history</summary>\n\n${headings(lines.slice(second), "####")}\n\n</details>`;
};

/**
 * Clients page: the game clients the dffoo_gateway list (clients.json) offers, with browser download links.
 * The server reads the list (src/admin_clients.js); it never downloads a client.
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Clients({ connected }){
    /**
     * @type {[import('./services/socket.js').RequestMap["getClients"]["response"]["payload"] | undefined, (any)=> void]}
     */
    const [clientData, setClientData] = useState();

    const [loading   , setLoading   ] = useState(false);

    const [error     , setError     ] = useState();

    useEffect(()=>{
        (async () => {
            if (connected && clientData == undefined) {
                await loadClients();
            }
        })();
    // runs when the connection comes up, the guard makes any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[connected]);

    async function loadClients() {
        setLoading(true);

        setError();

        try {
            const res = await request("getClients", {});

            if (res.type == "getClients") {
                setClientData(res.payload);
            } else {
                setError(res.payload.message);
            }
        } catch (err) {
            console.error(err);

            setError("The server did not answer.");
        }

        setLoading(false);
    };

    const clients = clientData == undefined ? [] : clientData.clients;

    const order = clientData == undefined ? VERSIONS : [clientData.version, ...VERSIONS.filter(v => v != clientData.version)];
    // a version the list names that is neither GL nor JP still shows, after them
    const versions = [...order, ...[...new Set(clients.map(c => c.game_version))].filter(v => !order.includes(v))];

    const groups = versions.map(version => ({ version, builds: clients.filter(c => c.game_version == version) })).filter(g => g.builds.length > 0);

    const clientList = (
        <div className="clients-list">
            {groups.map(group => (
                <div key={group.version}>
                    <div className="clients-group">
                        {group.version == "GL" ? <span title="Global">🌎</span> : <span title="Japanese" className="jpFlag miniFlag" />}
                        {` ${group.version} clients`}
                        {clientData != undefined && group.version == clientData.version ?
                            <span className="sub-header">{"  (the version this server runs)"}</span>
                            :
                            <span className="color-yellow clients-other">{`  This server runs ${clientData == undefined ? "" : clientData.version}: a ${group.version} client needs a ${group.version} server.`}</span>
                        }
                    </div>
                    <div className="card-list">
                    {group.builds.map(build => (
                        <div key={`${build.game_version}-${build.os}-${build.label}`} className="card">
                            <div className="card-name">
                                <span title={build.os} className={`clients-os ${build.os == "iOS" ? "ios" : "android"}`} />{build.label}
                            </div>
                            <div className="sub-header card-meta">
                                {[
                                    build.os,
                                    build.client_version ? `version ${build.client_version}` : "",
                                    sizeText(build.size),
                                    build.added ? `added ${build.added}` : ""
                                ].filter(Boolean).join(" · ")}
                            </div>
                            {build.desc ?
                                <Markdown className="card-notes sub-header" text={notesMarkdown(build.desc)} />
                                : ""
                            }
                            <div className="card-links">
                                Download from:
                                {build.mirrors.map(mirror => (
                                    <a key={mirror.key} className="clicky hyperlink" href={mirror.url} target="_blank" rel="noopener noreferrer">{mirror.name}</a>
                                ))}
                            </div>
                            {build.sha256 ?
                                <div className="sub-header card-hash" title="Check the downloaded file against this">sha256 {build.sha256}</div>
                                : ""
                            }
                        </div>
                    ))}
                    </div>
                </div>
            ))}
        </div>
    );

    return (
        <div className='main-holder'>
            <PageHeader title="Clients" sub="Game client downloads." onRefresh={loadClients} refreshing={loading} connected={connected} />
            <GeneralInfo>
                <li>The game clients required for this server.</li>
                <li>The links open in your browser: the server downloads nothing. Every mirror of a build is the same file.</li>
                <li>A GL client plays on a GL server, a JP client on a JP server.</li>
                <li>Android builds install as an APK. iOS builds are an IPA, which has to be sideloaded.</li>
            </GeneralInfo>
            {error == undefined ? "" :
                <div style={{fontSize: ".8rem"}} className="color-red">{error}</div>
            }
            {clientData == undefined ? "" :
                !clientData.success || clients.length == 0 ?
                    <div style={{fontSize: ".8rem"}} className={clientData.success ? "sub-header" : "color-red"}>{clientData.message}</div>
                    :
                    clientList
            }
        </div>
    )
}
