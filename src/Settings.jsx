import { useState, useEffect } from 'react';
import { request } from "./services/socket";
import "./css/Settings.css";

const PORT_PATTERN = /^([0-9]{1,4}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])$/;

const IPV4_PATTERN = /^(\d{1,3}\.){3}\d{1,3}$/;

/**
 * Settings page
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Settings({ connected, setNeedsRestart }) {
    /**
     * The values that differ from the loaded ones, as the server takes them (strings)
     *
     * @type {[{[key: string]: string}, (any)=> void]}
     */
    const [updatedValues , setUpdatedValues ] = useState({});

    const [portOK        , setPortOK        ] = useState(true);

    const [adminPortOK   , setAdminPortOK   ] = useState(true);

    const [coopPortOK    , setCoopPortOK    ] = useState(true);

    const [alphaPortOK   , setAlphaPortOK   ] = useState(true);

    const [IPAddressOK   , setIPAddressOK   ] = useState(true);
    /**
     * @type {[import('./services/socket.js').RequestMap["getEnvValues"]["response"]["payload"] | undefined, (any)=> void]}
     */
    const [envValues     , setEnvValues     ] = useState(undefined);

    const [BACKUP        , setBACKUP        ] = useState("30");

    const [VER           , setVER           ] = useState("GL");

    const [IP_ADDRESS    , setIP_ADDRESS    ] = useState("");

    const [PORT          , setPORT          ] = useState("8000");

    const [USE_HTTPS     , setUSE_HTTPS     ] = useState(false);

    const [ADMIN_PANEL   , setADMIN_PANEL   ] = useState(true);

    const [ADMIN_PORT    , setADMIN_PORT    ] = useState("8080");

    const [COOP          , setCOOP          ] = useState(false);

    const [COOP_PORT     , setCOOP_PORT     ] = useState("5055");

    const [ALPHA         , setALPHA         ] = useState(false);

    const [ALPHA_PORT    , setALPHA_PORT    ] = useState("8010");

    const [ADMIN_USERNAME, setADMIN_USERNAME] = useState("admin");
    /**
     * Never loaded from the server: empty means keep the current password
     */
    const [ADMIN_PASSWORD, setADMIN_PASSWORD] = useState("");

    const [LOG_LEVEL     , setLOG_LEVEL     ] = useState("error");

    const [logsPurged    , setLogsPurged    ] = useState();

    const [submitMessage , setSubmitMessage ] = useState();

    useEffect(() => {
        (async () => {
            if (envValues == undefined && connected) {
                try {
                    const response = await request("getEnvValues");

                    if (response.type === "getEnvValues") {
                        setEnvValues(response.payload);

                        setBACKUP(`${response.payload.BACKUP}`);

                        setVER(response.payload.VER);

                        setIP_ADDRESS(response.payload.IP_ADDRESS || "");

                        setPORT(`${response.payload.PORT}`);

                        setUSE_HTTPS(!!response.payload.USE_HTTPS);

                        setADMIN_PANEL(!!response.payload.ADMIN_PANEL);

                        setADMIN_PORT(`${response.payload.ADMIN_PORT}`);

                        setADMIN_USERNAME(response.payload.ADMIN_USERNAME);

                        setCOOP(!!response.payload.COOP);

                        setCOOP_PORT(`${response.payload.COOP_PORT}`);

                        setALPHA(!!response.payload.ALPHA);

                        setALPHA_PORT(`${response.payload.ALPHA_PORT}`);

                        setLOG_LEVEL(response.payload.LOG_LEVEL);
                    } else {
                        console.error("Error on getEnvValues return.");
                    }
                } catch (error) {
                    console.error("Error on getEnvValues request.");

                    console.error(error);
                }
            }
        })();
    // runs when the connection comes up, the guard makes any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [connected]);

    /**
     * Records a value for sending when it differs from the loaded one, and
     * drops it again when it is changed back. Always builds a new object.
     *
     * @param {string} key .env key
     * @param {string | boolean} value The value as typed
     * @param {boolean} [valid=true] An invalid value is never sent
     */
    function markChange(key, value, valid = true) {
        setUpdatedValues((prevValue) => {
            const next = { ...prevValue };

            const loaded = envValues == undefined ? undefined : envValues[key];

            if (!valid || `${loaded}` === `${value}`) {
                delete next[key];
            } else {
                next[key] = `${value}`;
            }

            return next;
        });
    };

    /**
     * Records the password only when the admin typed one; empty keeps the current password.
     *
     * @param {string} value
     */
    function markPassword(value) {
        setUpdatedValues((prevValue) => {
            const next = { ...prevValue };

            if (value === "") {
                delete next.ADMIN_PASSWORD;
            } else {
                next.ADMIN_PASSWORD = value;
            }

            return next;
        });
    };

    const handleChange = (e) => {
        const key = e.target.name;

        const value = e.target.value;

        const isChecked = !!e.target.checked;

        switch (key) {
            case "BACKUP":
                setBACKUP(value);

                markChange(key, value, /^\d+$/.test(value));
                break;
            case "VER":
                setVER(value);

                markChange(key, value, value == "GL" || value == "JP");
                break;
            case "IP_ADDRESS":
                {
                    setIP_ADDRESS(value);
                    // empty has the server auto detect the address
                    const ok = value === "" || IPV4_PATTERN.test(value);

                    setIPAddressOK(ok);

                    markChange(key, value, ok);
                }
                break;
            case "PORT":
                {
                    setPORT(value);

                    const ok = PORT_PATTERN.test(value);

                    setPortOK(ok);

                    markChange(key, value, ok);
                }
                break;
            case "ADMIN_PORT":
                {
                    setADMIN_PORT(value);

                    const ok = PORT_PATTERN.test(value);

                    setAdminPortOK(ok);

                    markChange(key, value, ok);
                }
                break;
            case "COOP_PORT":
                {
                    setCOOP_PORT(value);

                    const ok = PORT_PATTERN.test(value);

                    setCoopPortOK(ok);

                    markChange(key, value, ok);
                }
                break;
            case "ALPHA_PORT":
                {
                    setALPHA_PORT(value);

                    const ok = PORT_PATTERN.test(value);

                    setAlphaPortOK(ok);

                    markChange(key, value, ok);
                }
                break;
            case "USE_HTTPS":
                setUSE_HTTPS(isChecked);

                markChange(key, isChecked);
                break;
            case "ADMIN_PANEL":
                setADMIN_PANEL(isChecked);

                markChange(key, isChecked);
                break;
            case "COOP":
                setCOOP(isChecked);

                markChange(key, isChecked);
                break;
            case "ALPHA":
                setALPHA(isChecked);

                markChange(key, isChecked);
                break;
            case "ADMIN_USERNAME":
                setADMIN_USERNAME(value);

                markChange(key, value, value.trim() !== "");
                break;
            case "ADMIN_PASSWORD":
                setADMIN_PASSWORD(value);

                markPassword(value);
                break;
            case "LOG_LEVEL":
                setLOG_LEVEL(value);

                markChange(key, value);
                break;
            default:
                return;
        }
    };

    const hasUpdates = Object.keys(updatedValues).length > 0;

    const formOK = portOK && adminPortOK && coopPortOK && alphaPortOK && IPAddressOK;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!hasUpdates || !formOK) {
            return;
        }

        setSubmitMessage();

        const response = await request("setEnvValues", updatedValues);

        if (response.type === "setEnvValues") {
            setUpdatedValues({});

            setADMIN_PASSWORD("");

            if(response.payload.success == true){
                setEnvValues((prevValue) => ({ ...prevValue, ...updatedValues, ADMIN_PASSWORD: undefined }));

                setNeedsRestart(true);

                setSubmitMessage("Server settings updated! Restart the server to apply them.");
            } else {
                setSubmitMessage("No server settings were changed.");
            }
        } else {
            setSubmitMessage(`Server settings update failed: ${response.payload.message}`);

            console.error(response.payload.message);
        }
    };

    async function purgeLogs(){
        const response = await request("purgeLogs");

        if (response.type === "purgeLogs") {
            setLogsPurged("Logs Purged!");
        } else if(response.type === "error"){
            setLogsPurged(response.payload.message);

            console.error(response.payload.message);
        } else {
            setLogsPurged("Error purging log files.");

            console.error("Error purging log files.");
        }

        setTimeout(() => {
            setLogsPurged();
        },5000);
    };

    return (
        <div className='main-holder'>
            <h3>
                Settings
                <div className='sub-header'>
                    Edit the server configuration.
                </div>
            </h3>

            <form onSubmit={handleSubmit}>
                <div>

                    <div>Game Server</div>
                    <hr/>
                    <div className='settings-pad-top'>Region</div>
                    <label htmlFor="JP" style={{display:"flex", alignItems:"center"}}>
                        <input
                            type="radio"
                            name="VER"
                            id="JP"
                            value="JP"
                            checked={VER == "JP"}
                            onChange={(e) => handleChange(e)}
                        />
                        &nbsp;<span className="jpFlag" />&nbsp;(Japan)
                    </label>
                    <label htmlFor="GL" style={{display:"flex", alignItems:"center"}}>
                        <input
                            type="radio"
                            name="VER"
                            id="GL"
                            value="GL"
                            checked={VER == "GL"}
                            onChange={(e) => handleChange(e)}
                        />
                        &nbsp;<span className="glFlag" />&nbsp;(Global)
                    </label>
                </div>
                <div className='settings-pad-top'>Network Configuration</div>
                <div className="settings-sub">
                    <label htmlFor="IP_ADDRESS">
                        IP Address (v4):<br/>
                        <span className='sub-header'>leave empty to auto detect.</span>
                    </label>
                    <br/>
                    <div style={{display:"flex"}}>
                        <input
                            type="text"
                            name="IP_ADDRESS"
                            id="IP_ADDRESS"
                            value={IP_ADDRESS}
                            onChange={(e) => handleChange(e)}
                            placeholder="auto detect"
                        />
                        <span title={IPAddressOK ? "IP Address format ok!" : "IP Address in incorrect format"} >&nbsp;{IPAddressOK ? "✅" : "❌"}</span>
                    </div>
                    <br/>
                    <label htmlFor="PORT">
                        Port:
                    </label>
                    <br/>
                    <div style={{display:"flex"}}>
                        <input
                            type="number"
                            name="PORT"
                            id="PORT"
                            value={PORT}
                            onChange={(e) => handleChange(e)}
                            placeholder="8000"
                        />
                        <span title={portOK ? "Port format ok!" : "Port in incorrect format"}>&nbsp;{portOK ? "✅" : "❌"}</span>
                    </div>
                    <br/>
                    <input
                        type="checkbox"
                        name="COOP"
                        id="COOP"
                        checked={COOP}
                        title="Enable coop server."
                        onChange={(e) => handleChange(e)}
                    />
                    <label
                        htmlFor="COOP"
                        title="Enable coop server."
                    >
                        &nbsp;Enable Co-op?<br/>
                        <span className='sub-header'>Only if you plan to have multiple<br/>accounts playing at the same time.</span>
                    </label>
                    <br/>
                    <label htmlFor="COOP_PORT">
                        Co-op Port:
                    </label>
                    <br/>
                    <div style={{display:"flex"}}>
                        <input
                            type="number"
                            name="COOP_PORT"
                            id="COOP_PORT"
                            value={COOP_PORT}
                            onChange={(e) => handleChange(e)}
                            placeholder="5055"
                        />
                        <span title={coopPortOK ? "Port format ok!" : "Port in incorrect format"}>&nbsp;{coopPortOK ? "✅" : "❌"}</span>
                    </div>
                    <br/>
                    <input
                        type="checkbox"
                        name="ALPHA"
                        id="ALPHA"
                        checked={ALPHA}
                        title="Enable the alpha test board."
                        onChange={(e) => handleChange(e)}
                    />
                    <label
                        htmlFor="ALPHA"
                        title="Enable the alpha test board."
                    >
                        &nbsp;Enable Alpha test board?<br/>
                        <span className='sub-header'>Serves the alpha test board<br/>on its own port.</span>
                    </label>
                    <br/>
                    <label htmlFor="ALPHA_PORT">
                        Alpha Port:
                    </label>
                    <br/>
                    <div style={{display:"flex"}}>
                        <input
                            type="number"
                            name="ALPHA_PORT"
                            id="ALPHA_PORT"
                            value={ALPHA_PORT}
                            onChange={(e) => handleChange(e)}
                            placeholder="8010"
                        />
                        <span title={alphaPortOK ? "Port format ok!" : "Port in incorrect format"}>&nbsp;{alphaPortOK ? "✅" : "❌"}</span>
                    </div>
                    <br/>
                    <input
                        type="checkbox"
                        name="USE_HTTPS"
                        id="USE_HTTPS"
                        checked={USE_HTTPS}
                        title="Requires key.pem and cert.pem files in root of server folder."
                        onChange={(e) => handleChange(e)}
                    />
                    <label
                        htmlFor="USE_HTTPS"
                        title="Requires key.pem and cert.pem files in root of server folder."
                    >
                        &nbsp;Use HTTPS?<br/>
                        <span className='sub-header'>Requires key.pem & cert.pem<br/>files in root of server folder.</span>
                    </label>
                </div>

                <div >Server Management</div>
                <hr/>
                <div className="settings-sub">
                    <label htmlFor="BACKUP" className='settings-pad-top'>
                        Backup time:<br/>
                        <span className='sub-header'>in minutes.</span>
                    </label>
                    <br/>
                    <input
                        style={{display:"flex"}}
                        type="number"
                        name="BACKUP"
                        id="BACKUP"
                        value={BACKUP}
                        onChange={(e) => handleChange(e)}
                        placeholder="30"
                    />
                    <br/>
                    <label htmlFor="LOG_LEVEL">
                        Log level:
                    </label>
                    <br/>
                    <select
                        name="LOG_LEVEL"
                        id="LOG_LEVEL"
                        value={LOG_LEVEL}
                        onChange={(e) => handleChange(e)}
                    >
                        <option value="error">error</option>
                        <option value="debug">debug</option>
                        <option value="warn">warn</option>
                        <option value="info">info</option>
                    </select>
                    <br/>
                    <div
                        title="Delete old log files."
                        onClick={purgeLogs}
                        className='general-btn'
                    >
                        Purge Log Files
                    </div>
                    {logsPurged == undefined ? "":
                        <div style={{fontSize: ".8rem"}} className='color-yellow'>
                            {logsPurged}
                        </div>
                    }
                </div>

                <div>Admin Panel</div>
                <hr/>
                <div className="settings-sub">
                    <input
                        type="checkbox"
                        name="ADMIN_PANEL"
                        id="ADMIN_PANEL"
                        title="Disables this webpage, operate server VIA command lines."
                        checked={ADMIN_PANEL}
                        onChange={(e) => handleChange(e)}
                    />
                    <label
                        htmlFor="ADMIN_PANEL"
                        title="Disables this webpage, operate server VIA command lines."
                    >
                        &nbsp;Enabled?<br/>
                        <span className='sub-header' style={{display:"flex"}}>Disables this webpage, operate<br/>server with command lines ONLY.</span>
                    </label>
                    <br/>
                    <label htmlFor="ADMIN_USERNAME">
                        Username:
                    </label>
                    <br/>
                    <input
                        style={{display:"flex"}}
                        type="text"
                        name="ADMIN_USERNAME"
                        id="ADMIN_USERNAME"
                        value={ADMIN_USERNAME}
                        onChange={(e) => handleChange(e)}
                        placeholder="admin"
                    />
                    <br/>
                    <label htmlFor="ADMIN_PASSWORD">
                        Password:<br/>
                        <span className='sub-header'>the current one is never shown.</span>
                    </label>
                    <br/>
                    <input
                        style={{display:"flex"}}
                        type="password"
                        name="ADMIN_PASSWORD"
                        id="ADMIN_PASSWORD"
                        value={ADMIN_PASSWORD}
                        autoComplete="new-password"
                        onChange={(e) => handleChange(e)}
                        placeholder="leave empty to keep the current password"
                    />
                    <br/>
                    <label htmlFor="ADMIN_PORT">
                        Port:
                    </label>
                    <br/>
                    <div style={{display:"flex"}}>
                        <input
                            type="number"
                            name="ADMIN_PORT"
                            id="ADMIN_PORT"
                            value={ADMIN_PORT}
                            onChange={(e) => handleChange(e)}
                            placeholder="8080"
                        />
                        <span title={adminPortOK ? "Port format ok!" : "Port in incorrect format"}>&nbsp;{adminPortOK ? "✅" : "❌"}</span>
                    </div>
                </div>
                <button
                    className={hasUpdates && formOK ? 'btn-active' : 'btn-inactive'}
                    disabled={!hasUpdates || !formOK}
                    type="submit"
                >
                    Update Settings
                </button>
                {submitMessage == undefined ? "" :
                    <div style={{fontSize: ".8rem"}} className={submitMessage.startsWith("Server settings updated") ? "color-green" : "color-yellow"}>
                        {submitMessage}
                    </div>
                }
            </form>
        </div>
    )
}
