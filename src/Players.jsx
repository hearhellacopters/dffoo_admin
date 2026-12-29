import { useState, useEffect } from "react";
import { request } from "./services/socket.js";
import "./css/Players.css";

const PAGE_SIZE = 12;

/**
 * Players page
 *
 * @param {{connected: boolean, setNeedsRestart: (value: SetStateAction<boolean>) => void}} param0
 */
export default function Players({ connected, setNeedsRestart }){
    /**
     * One entry per player, its devices under it (the server's players table holds one row per device)
     *
     * @type {[import('./services/socket.js').RequestMap["getPlayerAccounts"]["response"]["payload"]["players"], (any)=> void]}
     */
    const [accounts     , setAccounts     ] = useState();
    /**
     * @type {["all" | "player_id" | "ip_address" | "uuid", (any)=> void]}
     */
    const [searchType   , setSearchType   ] = useState("all");

    const [searchValue  , setSearchValue  ] = useState("");

    const [page         , setPage         ] = useState(1);
    /**
     * `account` is the player entry; `device` the device row an unlink acts on
     *
     * @type {[{type: "delete" | "switch" | "unlink", account: any, device?: any} | undefined, (any)=> void]}
     */
    const [modal        , setModal        ] = useState();

    const [switchUUID   , setSwitchUUID   ] = useState("");

    const [actionMessage, setActionMessage] = useState();

    const [secretName   , setSecretName   ] = useState("");
    /**
     * @type {[{found: boolean, secret: string} | undefined, (any)=> void]}
     */
    const [secretResult , setSecretResult ] = useState();
    /**
     * The version the server runs: only its players can be changed
     *
     * @type {["GL" | "JP" | undefined, (any)=> void]}
     */
    const [serverVersion, setServerVersion] = useState();

    useEffect(()=>{
        (async () => {
            if (connected && accounts == undefined) {
                await loadAccounts();
            }
        })();
    // runs when the connection comes up, the guard makes any other run a no-op
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[connected]);

    /**
     * Loads accounts with the current search filter.
     *
     * Only one of uuid, player_id or ip_address can be set per request.
     */
    async function loadAccounts() {
        /**
         * @type {import('./services/socket.js').RequestMap["getPlayerAccounts"]["request"]["payload"]}
         */
        const payload = {};

        if (searchType != "all" && searchValue.trim() != "") {
            payload[searchType] = searchValue.trim();
        }

        try {
            const res = await request("getPlayerAccounts", payload);

            if (res.type == "getPlayerAccounts") {
                // success false with no players is a search that matched nothing, not an error
                setAccounts(res.payload.players || []);

                setServerVersion(res.payload.version);

                setPage(1);
            } else {
                console.error(res.payload.message);
            }
        } catch (error) {
            console.error(error);
        }
    };

    async function handleSearch(e) {
        e.preventDefault();

        await loadAccounts();
    };

    async function clearSearch() {
        setSearchType("all");

        setSearchValue("");

        try {
            const res = await request("getPlayerAccounts", {});

            if (res.type == "getPlayerAccounts") {
                setAccounts(res.payload.players || []);

                setServerVersion(res.payload.version);

                setPage(1);
            } else {
                console.error(res.payload.message);
            }
        } catch (error) {
            console.error(error);
        }
    };

    function openModal(type, account, device) {
        setActionMessage();

        setSwitchUUID("");

        setModal({ type: type, account: account, device: device });
    };

    function closeModal() {
        setModal();

        setSwitchUUID("");
    };

    async function confirmDelete() {
        if (modal == undefined) {
            return;
        }

        try {
            // any of the player's device rows names it: the server deletes the player and all its devices. A player
            // no device is linked to is named by its id
            const res = await request("deletePlayerID", modal.account.devices.length > 0 ?
                { id: modal.account.devices[0].id, version: modal.account.version } :
                { player_id: modal.account.player_id, version: modal.account.version });

            if (res.type == "deletePlayerID" && res.payload.success) {
                setActionMessage(`Account ${modal.account.player_id} deleted.`);

                await loadAccounts();
            } else if (res.type == "error") {
                setActionMessage(res.payload.message);

                console.error(res.payload.message);
            } else {
                setActionMessage(`Couldn't delete account ${modal.account.player_id}.`);
            }
        } catch (error) {
            console.error(error);
        }

        closeModal();
    };

    async function confirmUnlink() {
        if (modal == undefined || modal.device == undefined) {
            return;
        }

        try {
            const res = await request("deletePlayerAccount", { id: modal.device.id, version: modal.account.version });

            if (res.type == "deletePlayerAccount" && res.payload.success) {
                setActionMessage(`Device ${modal.device.uuid} unlinked from ${modal.account.player_id}.`);

                await loadAccounts();
            } else if (res.type == "error") {
                setActionMessage(res.payload.message);

                console.error(res.payload.message);
            } else {
                setActionMessage(`Couldn't unlink device ${modal.device.uuid}.`);
            }
        } catch (error) {
            console.error(error);
        }

        closeModal();
    };

    async function confirmSwitch() {
        if (modal == undefined || switchUUID.trim() == "") {
            return;
        }

        try {
            const res = await request("switchDevice", {
                uuid: switchUUID.trim(),
                player_id: modal.account.player_id,
                version: modal.account.version
            });

            if (res.type == "switchDevice" && res.payload.success) {
                setActionMessage(`Account ${modal.account.player_id} linked to device ${switchUUID.trim()}.`);

                await loadAccounts();
            } else if (res.type == "error") {
                setActionMessage(res.payload.message);

                console.error(res.payload.message);
            } else {
                setActionMessage(`Couldn't switch device for ${modal.account.player_id}.`);
            }
        } catch (error) {
            console.error(error);
        }

        closeModal();
    };

    async function getSecret(e) {
        e.preventDefault();

        if (secretName.trim() == "") {
            return;
        }

        try {
            const res = await request("getSecret", { username: secretName.trim() });

            if (res.type == "getSecret") {
                setSecretResult({ found: res.payload.success, secret: res.payload.secret });
            } else {
                setSecretResult({ found: false, secret: "" });

                console.error(res.payload.message);
            }
        } catch (error) {
            console.error(error);
        }
    };

    /**
     * Why another version's player has no actions here
     *
     * @param {{version: string}} account
     * @returns {string}
     */
    function otherVersionTitle(account) {
        return `A ${account.version} player: start the server as ${account.version} to change it.`;
    };

    /**
     * What a device that loses its player still holds: the game keeps the opened quests in its own save, and would show
     * them to the next player there. GL's client resets itself when the server asks, JP's has to be reset by hand
     *
     * @param {{version: string}} account
     * @returns {string}
     */
    function deviceResetNote(account) {
        return account.version == "GL" ?
            "The game on a device still remembers which quests this player opened. It asks to be reset the next time it starts: answer Yes, and the new player there starts clean." :
            "The game on a device still remembers which quests this player opened, and would show them as open to the next one. First choose ユーザーデータ削除 (Delete User Data) in the game's Options on that device.";
    };

    const totalPages = accounts == undefined ? 1 : Math.max(1, Math.ceil(accounts.length / PAGE_SIZE));

    const pageAccounts = accounts == undefined ? [] : accounts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const accountsList = (
        <div className="players-list">
            {pageAccounts.length == 0 ?
                <div className="sub-header">No accounts found.</div>
                :
                pageAccounts.map(account => (
                    <div key={`${account.version}-${account.player_id}`} className="players-card">
                        <div className="players-card-top">
                            {account.version == "GL" ? <span title="Global">🌎</span> : <span title="Japanese" className="jpFlag miniFlag" />}
                            <span title="Player ID" className="color-yellow">{account.player_id}</span>
                            {account.rebalance ? <span title="Rebalance active">⚖️</span> : ""}
                        </div>
                        <div className="players-card-id">
                            <div style={{paddingBottom:"6px"}} title="Nickname">
                                {account.nickname == "" ? <span className="sub-header">(no nickname yet)</span> : account.nickname}
                                {account.player_rank > 0 ? <span className="sub-header">{`  Rank ${account.player_rank}`}</span> : ""}
                            </div>
                            <div className="sub-header">
                                {`Created ${account.created_at}`}
                                {account.site_users > 0 ? ` · on ${account.site_users} site user${account.site_users == 1 ? "" : "s"}` : " · not on a site user"}
                            </div>
                        </div>
                        <div className="players-devices">
                            <div className="sub-header">{account.devices.length == 0 ?
                                (account.editable ? "No device linked: Switch Device links one." : "No device linked.") :
                                `${account.devices.length} device${account.devices.length == 1 ? "" : "s"}:`}</div>
                            {account.devices.map(device => (
                                <div key={device.id} className="players-device">
                                    <div className="players-device-info">
                                        <div title="Device UUID" className="players-uuid">
                                            {device.online ? <span title="A live session on this device">🟢 </span> : "📱 "}
                                            {device.uuid}
                                        </div>
                                        <div className="sub-header">
                                            <span title="Address the device was first bound from">{device.ip_address}</span>
                                            {` · ${device.created_at}`}
                                            {device.udcp_status == 2 ? " · linked on the account site" : ""}
                                        </div>
                                    </div>
                                    {account.devices.length > 1 && account.editable ?
                                        <div title="Remove this device from the player (the player keeps its data)" className="general-btn players-btn players-device-btn" onClick={() => openModal("unlink", account, device)}>
                                            Unlink
                                        </div>
                                        :
                                        <div title={account.editable ? "The player's only device: delete the player instead" : otherVersionTitle(account)} className="general-btn-inactive players-btn players-device-btn">
                                            Unlink
                                        </div>
                                    }
                                </div>
                            ))}
                        </div>
                        {account.editable ?
                            <div className="players-card-actions">
                                <div title="Link another device UUID to this player" className="general-btn players-btn" onClick={() => openModal("switch", account)}>
                                    Switch Device
                                </div>
                                <div title="Delete this player, its data and all its devices" className="btn-reset players-btn players-delete-btn" onClick={() => openModal("delete", account)}>
                                    Delete
                                </div>
                            </div>
                            :
                            <div className="players-card-actions">
                                <div title={otherVersionTitle(account)} className="general-btn-inactive players-btn">
                                    Switch Device
                                </div>
                                <div title={otherVersionTitle(account)} className="general-btn-inactive players-btn">
                                    Delete
                                </div>
                                <div className="sub-header players-other-note">{otherVersionTitle(account)}</div>
                            </div>
                        }
                    </div>
                ))
            }
        </div>
    );

    const pagination = (
        <div className="players-pagination">
            <div className={`general-btn${page <= 1 ? "-inactive" : ""} players-btn`} onClick={() => page > 1 && setPage(page - 1)}>
                ◀ Prev
            </div>
            <span className="players-page-info">
                {`Page ${page} of ${totalPages}`}
                <span className="sub-header">{accounts == undefined ? "" : ` (${accounts.length} player${accounts.length == 1 ? "" : "s"})`}</span>
            </span>
            <div className={`general-btn${page >= totalPages ? "-inactive" : ""} players-btn`} onClick={() => page < totalPages && setPage(page + 1)}>
                Next ▶
            </div>
        </div>
    );

    return (
        <div className='main-holder'>
            <h3>
                Players
                <div className='sub-header'>
                    Player Account Management.
                </div>
            </h3>

            <div>Search Accounts:</div>
            <hr/>
            <div style={{fontSize: "0.8rem"}}>
                <ul style={{paddingInlineStart:"1.5rem", marginBlockEnd: "0rem"}}>
                    <li>One card per player, every device (game install) bound to it listed under it. A player whose devices were all moved to other players is listed with none.</li>
                    <li>{`GL and JP players are both listed, each marked with its version. Only the running version's players (${serverVersion || "this server's"}) can be unlinked, switched or deleted here.`}</li>
                    <li>A search is an exact match on one of uuid / player_id / ip_address, and answers the whole player.</li>
                    <li>The dummy test account is never listed.</li>
                </ul>
            </div>
            <form onSubmit={handleSearch} className="players-search">
                <select
                    name="searchType"
                    value={searchType}
                    onChange={(e) => setSearchType(e.target.value)}
                >
                    <option value="all">All accounts</option>
                    <option value="player_id">Player ID</option>
                    <option value="ip_address">IP Address</option>
                    <option value="uuid">Device UUID</option>
                </select>
                &nbsp;
                <input
                    type="text"
                    name="searchValue"
                    value={searchValue}
                    disabled={searchType == "all"}
                    onChange={(e) => setSearchValue(e.target.value)}
                    placeholder={searchType == "all" ? "Lists all accounts" : `Exact ${searchType}`}
                />
                &nbsp;
                <button className="general-btn players-btn" type="submit">Search</button>
                &nbsp;
                <div className="general-btn players-btn" onClick={clearSearch}>Reset</div>
            </form>
            {actionMessage == undefined ? "" :
                <div style={{fontSize: ".8rem"}} className="color-yellow">{actionMessage}</div>
            }
            {accounts == undefined ? "" :
                <>
                    {accountsList}
                    {pagination}
                </>
            }

            <div style={{marginTop: "10px"}}>Password Reset:</div>
            <hr/>
            <div style={{fontSize: "0.8rem"}}>
                <ul style={{paddingInlineStart:"1.5rem", marginBlockEnd: "0rem"}}>
                    <li>Looks up the password reset secret for a user account by username.</li>
                    <li>Usernames and passwords are one-way hashed, they can not be recovered, only reset.</li>
                </ul>
            </div>
            <form onSubmit={getSecret} className="players-search">
                <input
                    type="text"
                    name="secretName"
                    value={secretName}
                    onChange={(e) => setSecretName(e.target.value)}
                    placeholder="Account username"
                />
                &nbsp;
                <button className="general-btn players-btn" type="submit">Get Reset Secret</button>
            </form>
            {secretResult == undefined ? "" :
                secretResult.found ?
                    <div style={{fontSize: ".8rem"}}>
                        Reset secret: <span className="color-yellow">{secretResult.secret}</span>
                    </div>
                    :
                    <div style={{fontSize: ".8rem"}} className="color-red">
                        Account not found. Usernames are one-way hashed, check the exact spelling.
                    </div>
            }

            {modal == undefined ? "" :
                <div className="players-modal-overlay" onClick={closeModal}>
                    <div className="players-modal" onClick={(e) => e.stopPropagation()}>
                        {modal.type == "unlink" ?
                            <>
                                <div>Unlink Device</div>
                                <hr/>
                                <div style={{fontSize: ".8rem"}}>
                                    Remove device <span className="sub-header">{modal.device.uuid}</span> from <span className="color-yellow">{modal.account.player_id}</span>?
                                    <ul style={{paddingInlineStart:"1.5rem"}}>
                                        <li>The player and its data stay, on its other devices.</li>
                                        <li>A game still running on this device is logged out, and starts a new account there next time.</li>
                                        <li><span className="color-yellow">{deviceResetNote(modal.account)}</span></li>
                                    </ul>
                                </div>
                                <div className="players-modal-buttons">
                                    <div className="general-btn players-btn" onClick={closeModal}>Cancel</div>
                                    <div className="btn-reset players-btn players-delete-btn" onClick={confirmUnlink}>Unlink</div>
                                </div>
                            </>
                            :
                        modal.type == "delete" ?
                            <>
                                <div className="color-red">Delete Account</div>
                                <hr/>
                                <div style={{fontSize: ".8rem"}}>
                                    Are you sure you want to delete <span className="color-yellow">{modal.account.player_id}</span>?
                                    <ul style={{paddingInlineStart:"1.5rem"}}>
                                        <li>All player data for this account will be deleted.</li>
                                        <li>{`All ${modal.account.devices.length} device${modal.account.devices.length == 1 ? "" : "s"} linked to it are removed.`}</li>
                                        <li>It is taken off every account site user's list.</li>
                                        {modal.account.devices.length == 0 ? "" : <li><span className="color-yellow">{deviceResetNote(modal.account)}</span></li>}
                                        <li><span className="color-red">This can not be undone.</span></li>
                                    </ul>
                                </div>
                                <div className="players-modal-buttons">
                                    <div className="general-btn players-btn" onClick={closeModal}>Cancel</div>
                                    <div className="btn-reset players-btn players-delete-btn" onClick={confirmDelete}>Delete</div>
                                </div>
                            </>
                            :
                            <>
                                <div>Switch Device</div>
                                <hr/>
                                <div style={{fontSize: ".8rem"}}>
                                    Moves a device onto <span className="color-yellow">{modal.account.player_id}</span>: the game install with that UUID (one that has already opened this server) plays this player from its next start.
                                    <br/><br/>
                                    <span className="color-yellow">If another player was played on that device, choose {modal.account.version == "GL" ? "Delete User Data" : "ユーザーデータ削除 (Delete User Data)"} in the game&apos;s Options there first, start the game once, then enter the UUID it has now. Without that, this player sees the other one&apos;s quests as open.</span>
                                    <br/><br/>
                                    {modal.account.devices.length == 0 ? "Current device: none" : `Current device${modal.account.devices.length == 1 ? "" : "s"}:`}<br/>
                                    {modal.account.devices.map(device => <div key={device.id} className="sub-header">{device.uuid}</div>)}
                                </div>
                                <br/>
                                <label htmlFor="switchUUID" style={{fontSize: ".8rem"}}>
                                    New device UUID:
                                </label>
                                <br/>
                                <input
                                    style={{width: "95%"}}
                                    type="text"
                                    name="switchUUID"
                                    id="switchUUID"
                                    value={switchUUID}
                                    onChange={(e) => setSwitchUUID(e.target.value)}
                                    placeholder="550e8400-e29b-41d4-a716-446655440000"
                                />
                                <div className="players-modal-buttons">
                                    <div className="general-btn players-btn" onClick={closeModal}>Cancel</div>
                                    <div className={`general-btn${switchUUID.trim() == "" ? "-inactive" : ""} players-btn`} onClick={confirmSwitch}>Switch</div>
                                </div>
                            </>
                        }
                    </div>
                </div>
            }
        </div>
    )
}
