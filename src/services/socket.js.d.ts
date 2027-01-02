// @ts-check

/**
 * Increasing unique number for tracking requests and returns
 */
type id = number;

/**
 * Single response type
 */
export type typeMsgRequests =
    | "downloadLog"
    | "error"
    | "timeRequest"
    | "getPatches"
    | "getServerDB"
    | "displayURLs"
    | "getEnvValues"
    | "getConstValues"
    | "setEnvValues"
    | "startProcess"
    | "test"
    | "restartServer"
    | "shutdownServer"
    | "installAsset"  
    | "uninstallAsset"
    | "installPatch"  
    | "uninstallPatch"
    | "deletePlayerAccount"
    | "deletePlayerID"
    | "getPlayerAccounts"
    | "getSecret"
    | "checkServerVersion"
    | "switchDevice"
    | "getClients"
    | "getSetupGuide"
    | "getServerUpdate"
    | "downloadServerUpdate"
    | "discardServerUpdate"
    | "restartToUpdate"
    | "betaState"
    | "betaKey"
    | "purgeLogs";

/**
 * Message type to subscribe (has more than 1 response) 
 * 
 * Jobs use `jobId` to track
 */
export type typeMsgSubscribe =
    | "log"
    | "jobProgress"
    | "jobComplete"
    | "jobState";

/**
 * The jobs the server runs one at a time
 */
export type JobType =
    | "installAsset"
    | "uninstallAsset"
    | "installPatch"
    | "uninstallPatch"
    | "downloadServerUpdate"
    | "purgeLogs";

/**
 * A server build for one system, as the Server page lists it
 */
export interface ServerBuild {
    /** e.g. win-x64 */
    target: string;
    file: string;
    /** bytes, 0 when unknown */
    size: number;
    sha256: string;
    /** Google Drive, then Mega, then GitHub; empty for a build that is handed out, not downloaded */
    mirrors: { key: string; name: string; url: string }[];
}

/**
 * The server's job slot as the panel caches it (see `subscribeJobState`)
 */
export interface JobState {
    /**
     * A job is running on the server
     */
    running: boolean;
    /**
     * Job reference, `null` when the server never reported one
     */
    jobId: number | null;
    /**
     * Which job it is, `null` when unknown (a job another tab started)
     */
    type: JobType | null;
    /**
     * The patch a patch job works on, or the package of an asset job ("GL_Android"); `null` for any other job
     */
    name: string | null;
    /**
     * Title of task
     */
    task: string;
    /**
     * Current step in process
     */
    status: string;
    /**
     * % of 100
     */
    progress: number;
    /**
     * Set once the job completed
     */
    success: boolean | undefined;
}

export interface RequestMap {
    /**
     * response only {@link typeMsgSubscribe}
     */
    log: {
        request: {
            type: "log",
            id: id,
            payload: any
        },
        response: {
            type: "log",
            id: id,
            payload: {
                /**
                 * Log message as text
                 */
                text: string,
                /**
                 * Log message as html
                 */
                html: string
            };
        }
    },
    /**
     * Downloads the current log file from the server
     */
    downloadLog: {
        request: {
            type: "downloadLog",
            id: id,
            payload: any
        },
        response: {
            type: "downloadLog",
            id: id,
            payload: {
                /**
                 * Log file name
                 */
                name: string,
                /**
                 * Log text data
                 */
                text: string
            };
        }
    },
    /**
     * response only
     */
    error: {
        request: {
            type: "error",
            id: id,
            payload: any
        },
        response: {
            type: "error",
            id: id,
            payload: {
                /**
                 * Error message
                 */
                message: string,
                /**
                 * Set when the failure was the internet (offline, or the gateway blocked): the server still runs
                 */
                offline?: boolean,
                /**
                 * JobId that errored
                 */
                jobId?: number
            }
        }
    },
    /**
     * Test function for general ping
     */
    timeRequest: {
        request: {
            type: "timeRequest",
            id: id,
            payload: any
        },
        response: {
            type: "timeRequest",
            id: id,
            payload: {
                /**
                 * Server time
                 */
                time: string
            }
        }
    },
    /**
     * gets the current constants that the server is working with
     */
    getConstValues:{
        request: {
            type: "getConstValues",
            id: id,
            payload: any
        },
        response: {
            type: "getConstValues",
            id: id,
            payload: {
                /**
                 * Version of the game the server is running
                 */
                VER: "GL" | "JP";
                /**
                 * Server software version number
                 */
                SERVER_VERSION: string;
                /**
                 * full url of the game server
                 */
                SERVER_URL: string;
                /**
                 * IP Address the server runs on
                 */
                IP_ADDRESS: string;
                /**
                 * Port the game server is runnning on (not admin panel)
                 */
                PORT: string;
                /**
                 * Admin panel port
                 */
                ADMIN_PORT: string;
                /**
                 * If the Photon co-op UDP server is on
                 */
                COOP: boolean;
                /**
                 * UDP port of the Photon co-op server
                 */
                COOP_PORT: string;
                /**
                 * Machine operating system
                 */
                MACHINE_OS: string;
                /**
                 * Machine architecture like `x64` or `arm64`
                 */
                MACHINE_ARCH: string;
            }
        }
    },
    /**
     * Displays in the log where you can manually download the asset or patch data with instructions 
     */
    displayURLs:{
        request:{
            type: "displayURLs",
            id: id,
            payload: any
        },
        response: {
            type: "displayURLs",
            id: id,
            payload: {
                success: boolean,
                data: {
                    string: boolean, 
                    link: boolean, 
                    text: string 
                }[]
            }
        }
    },
    /**
     * Gets the currently available patch list to check against the current installed patches 
     */
    getPatches:{
        request:{
            type: "getPatches",
            id: id,
            payload: any
        },
        response:{
            type: "getPatches",
            id: id,
            payload: {
                name: string;
                file: string;
                patch_version: string;
                game_version: "GL" | "JP";
                min_server_version: string;
                desc: string;
                requires: {
                    name: string;
                    patch_version: string;
                }[];
                conflicts: {
                    name: string;
                    patch_version: string;
                }[];
                hash: string,
                files: {
                    name: string;
                    mega: string;
                    google: string;
                    hash: string;
                    /**
                     * Added by the server: the browser download links of this part
                     * (Google Drive first, then the Mega mirror), only for an id that
                     * reads as one. Saved into the server's `/patches` folder, the
                     * install finds the part and skips its download.
                     */
                    links: {
                        title: "Google Drive" | "Mega";
                        url: string;
                    }[];
                }[]
            }[]
        }
    },
    /**
     * current server running config, including the assets packages and patches installed
     */
    getServerDB:{
        request:{
            type: "getServerDB",
            id: id,
            payload: any
        },
        response:{
            type: "getServerDB",
            id: id,
            payload: {
                ins_id: number;
                uid: number;
                player_id: number;
                player_accounts: number,
                assets: {
                    GL: {
                        Android?: string | undefined;
                        iOS?: string | undefined;
                    };
                    JP: {
                        Android?: string | undefined;
                        iOS?: string | undefined;
                    };
                };
                patches: {
                    name: string;
                    patch_version: string;
                    game_version: "GL" | "JP";
                    requires: {
                        name: string;
                        patch_version: string;
                    }[];
                    conflicts: {
                        name: string;
                        patch_version: string;
                    }[];
                    hasAssets: boolean;
                    hasConfigs: boolean;
                    hash: string;
                }[];
            }
        }
    },
    /**
     * Editable values for setting the .env file
     */
    getEnvValues: {
        request: {
            type: "getEnvValues",
            id: id,
            payload: any
        },
        response: {
            type: "getEnvValues",
            id: id,
            payload: {
                /**
                 * Time your server backs up the DB in minutes
                 */
                BACKUP: number;
                /**
                 * Version of the game the server is running
                 */
                VER: "GL"|"JP";
                /**
                 * IP Address of the server. `""` has the server auto detect it
                 */
                IP_ADDRESS: string;
                /**
                 * Port the server is runnning on (not admin panel)
                 */
                PORT: string;
                /**
                 * For using https instead of http (advanced stuff)
                 */
                USE_HTTPS: boolean;
                /**
                 * if the admin panel is active
                 */
                ADMIN_PANEL: boolean;
                /**
                 * Admin panel port (the server falls back to 8080)
                 */
                ADMIN_PORT: string;
                /**
                 * Admin panel username. The password is never sent to the panel
                 */
                ADMIN_USERNAME: string;
                /**
                 * Enables the Photon co-op UDP server.
                 */
                COOP: boolean;
                /**
                 * UDP port for the Photon co-op server. The client always expects 5055.
                 */
                COOP_PORT: string;
                /**
                 * Level the log file writes at
                 */
                LOG_LEVEL: "debug"| "warn" | "error" | "info";
                /**
                 * A beta server's own level, used whatever LOG_LEVEL says; absent once the beta is over
                 */
                LOG_LEVEL_FORCED?: string;
            }
        }
    },
    /**
     * update {@link RequestMap.getEnvValues}
     *
     * Only the changed keys are sent. `ADMIN_PASSWORD` is sent only when the
     * admin typed a new one: the server ignores it when absent or `""`.
     */
    setEnvValues: {
        request: {
            type: "setEnvValues",
            id: id,
            payload: {
                /**
                 * Values from {@link RequestMap.getEnvValues}, plus `ADMIN_PASSWORD`
                 */
                [key:string]: string
            }
        },
        response: {
            type: "setEnvValues",
            id: id,
            payload: {
                /**
                 * Return only. If server set the value
                 */
                success: boolean
            }
        }
    },
    /**
     * test function
     */
    startProcess: {
        request: {
            type: "startProcess",
            id: id,
            payload: any
        },
        response: {
            type: "startProcess",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * test function
     */
    test: {
        request: {
            type: "test",
            id: id,
            payload: any
        },
        response: {
            type: "test",
            id: id,
            payload: {
                message: string
            }
        }
    },
    /**
     * Gets the current server software version and checks if there is an update
     */
    checkServerVersion: {
        request: {
            type: "checkServerVersion",
            id: id,
            payload: any
        },
        response: {
            type: "checkServerVersion",
            id: id,
            payload: {
                update: boolean,
                version: string,
                urls: {
                    title: string,
                    url: string
                }[],
                /**
                 * The update list could not be reached (offline, or the gateway blocked)
                 */
                offline?: boolean
            }
        }
    },
    /**
     * response only {@link typeMsgSubscribe}
     */
    jobProgress: {
        request: {
            type: "jobProgress",
            id: id,
            payload: any
        },
        response: {
            type: "jobProgress",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Title of task
                 */
                task: string,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * response only {@link typeMsgSubscribe}
     */
    jobComplete: {
        request: {
            type: "jobComplete",
            id: id,
            payload: any
        },
        response: {
            type: "jobComplete",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Title of task
                 */
                task: string,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                success: boolean
            }
        }
    },
    /**
     * response only {@link typeMsgSubscribe}
     *
     * Sent once right after the socket connects: the server's job slot, so a
     * reload or reconnect during an install can resume following the job.
     */
    jobState: {
        request: {
            type: "jobState",
            id: id,
            payload: any
        },
        response: {
            type: "jobState",
            id: id,
            payload: {
                /**
                 * A job is running
                 */
                running: boolean,
                /**
                 * Job reference for subscribe, `null` when none
                 */
                jobId: number | null,
                /**
                 * Which job it is, `null` when none
                 */
                type: JobType | null,
                /**
                 * The patch a patch job works on, or the package of an asset job ("GL_Android"); `null` for any other job
                 */
                name: string | null,
                /**
                 * Title of task
                 */
                task: string,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * restarts the server instance (not a full restart)
     */
    restartServer: {
        request: {
            type: "restartServer",
            id: id,
            payload: any
        },
        response: {
            type: "restartServer",
            id: id,
            payload: {
                /**
                 * Return only. If server will reset
                 */
                success: boolean
            }
        }
    },
    /**
     * kill the process
     */
    shutdownServer: {
        request: {
            type: "shutdownServer",
            id: id,
            payload: any
        },
        response: {
            type: "shutdownServer",
            id: id,
            payload: {
                /**
                 * Return only. If server will shut down
                 */
                success: boolean
            }
        }
    },
    /**
     * Installs an asset package
     * 
     * Gets updates with jobId
     */
    installAsset: {
        request: {
            type: "installAsset",
            id: id,
            payload: {
                /**
                 * Language type
                 */
                version: "GL" | "JP",
                /**
                 * Device version
                 */
                os: "Android" | "iOS",
                /**
                 * delete zip after downloading
                 */
                deleteAfter : boolean
            }
        },
        response: {
            type: "installAsset",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * Uninstalls an asset package
     * 
     * Gets updates with jobId
     */
    uninstallAsset: {
        request: {
            type: "uninstallAsset",
            id: id,
            payload: {
                /**
                 * Language type
                 */
                version: "GL" | "JP",
                /**
                 * Device version
                 */
                os: "Android" | "iOS"
            }
        },
        response: {
            type: "uninstallAsset",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * Installs a patch
     * 
     * Gets updates with jobId
     */
    installPatch: {
        request: {
            type: "installPatch",
            id: id,
            payload: {
                /**
                 * Patch name
                 */
                patch: string,
                /**
                 * delete zip after downloading
                 */
                deleteAfter : boolean
            }
        },
        response: {
            type: "installPatch",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * Uninstalls a patch
     * 
     * Gets updates with jobId
     */
    uninstallPatch: {
        request: {
            type: "uninstallPatch",
            id: id,
            payload: {
                /**
                 * Patch name
                 */
                patch: string
            }
        },
        response: {
            type: "uninstallPatch",
            id: id,
            payload: {
                /**
                 * Job reference for subscribe
                 */
                jobId: number,
                /**
                 * Current step in process
                 */
                status: string,
                /**
                 * % of 100
                 */
                progress: number
            }
        }
    },
    /**
     * Deletes a player account link to the device from the db.
     * 
     * Doesn't delete player_id data
     */
    /**
     * Unlinks one device row from its player (the player and its data stay).
     * Refused for a player's only device: that is a `deletePlayerID`.
     */
    deletePlayerAccount:{
        request: {
            type: "deletePlayerAccount",
            id: id,
            payload: {
                id: number,
                /**
                 * The player entry's version. Device row ids repeat across GL and JP, and the server
                 * refuses another version's player (only the running version's can be changed)
                 */
                version?: "GL" | "JP"
            }
        },
        response: {
            type: "deletePlayerAccount",
            id: id,
            payload: {
                success: boolean
            }
        }
    },
    /**
     * Deletes a player_id from the db. Deletes player_id data as well
     * 
     * Replaces any user accounts with player_id with a new one
     */
    deletePlayerID:{
        request: {
            type: "deletePlayerID",
            id: id,
            payload: {
                id: number,
                /**
                 * The player entry's version, refused when it is not the running one
                 */
                version?: "GL" | "JP"
            }
        },
        response: {
            type: "deletePlayerID",
            id: id,
            payload: {
                success: boolean
            }
        }
    },
    /**
     * Gets all accounts if a value isn't set
     *
     * Only set one uuid, player_id or ip_address. The match is exact.
     * The dummy account 999999999 is never listed.
     */
    getPlayerAccounts: {
        request: {
            type: "getPlayerAccounts",
            id: id,
            payload: {
                uuid?: string;
                player_id?: string;
                ip_address?: string;
            }
        },
        response: {
            type: "getPlayerAccounts",
            id: id,
            payload: {
                /**
                 * Return only. `false` with `players: []` means nothing matched, a normal empty result
                 */
                success: boolean,
                /**
                 * Return only. One entry per player, every device bound to it under it (the
                 * server's `players` table is a device table, one row per game install).
                 * A uuid / ip_address search answers the whole player behind the matching device.
                 */
                /**
                 * Return only. The version the server runs: only its players can be changed
                 */
                version: "GL" | "JP",
                players: {
                    player_id: string;
                    /** the version whose users.db holds the player; GL and JP are both listed */
                    version: "GL" | "JP";
                    /** the running version's player: only those can be unlinked, switched or deleted */
                    editable: boolean;
                    rebalance: number;
                    /** the first device row's */
                    created_at: string;
                    /** off the player's user_data, "" when unnamed */
                    nickname: string;
                    player_rank: number;
                    /** account site users listing the player */
                    site_users: number;
                    devices: {
                        /** the device row id, what `deletePlayerAccount` takes */
                        id: number;
                        uuid: string;
                        ip_address: string;
                        /** 2 once bound through the account site */
                        udcp_status: number;
                        created_at: string;
                        /** a live, unrevoked session of the device */
                        online: boolean;
                    }[]
                }[]
            }
        }
    },
    /**
     * Gets the user account (bridge replacement login software) password reset secret
     */
    getSecret: {
        request: {
            type: "getSecret",
            id: id,
            payload: {
                /**
                 * account username
                 */
                username: string
            }
        },
        response: {
            type: "getSecret",
            id: id,
            payload: {
                /**
                 * Return only. If server was able to find account and get secret
                 */
                success: boolean
                /**
                 * Return only. User account secret
                 */
                secret: string
            }
        }
    },
    /**
     * switches a player_id attached to a uuid
     */
    switchDevice: {
        request: {
            type: "switchDevice",
            id: id,
            payload: {
                /**
                 * device id you want to switch account on
                 */
                uuid: string,
                /**
                 * account to switch it to
                 */
                player_id: string,
                /**
                 * The player entry's version, refused when it is not the running one
                 */
                version?: "GL" | "JP"
            }
        },
        response: {
            type: "switchDevice",
            id: id,
            payload: {
                /**
                 * Return only. If server switched accounts
                 */
                success: boolean
            }
        }
    },
    /**
     * The Server page: this server, the newest release of its channel and what changed since, and the
     * staged update (src/server_update.js)
     */
    getServerUpdate: {
        request: {
            type: "getServerUpdate",
            id: id,
            payload: any
        },
        response: {
            type: "getServerUpdate",
            id: id,
            payload: {
                running: {
                    version: string;
                    /** e.g. win-x64, "" for a system no build is made for */
                    target: string;
                    channel: "beta" | "release" | string;
                    packaged: boolean;
                    /** started through its launcher: only then can it update itself */
                    launched: boolean;
                };
                /** the server list could not be read */
                offline: boolean;
                /** why there is nothing to show, "" otherwise */
                message: string;
                /** a newer release of this server's channel is out */
                update: boolean;
                latest: {
                    version: string;
                    released: string;
                    /** markdown */
                    desc: string;
                    build: ServerBuild | null;
                    others: ServerBuild[];
                    /** the name of a zip on this machine that may be this machine's build (by name or size; hashed when installed), "" when none */
                    local: string;
                } | null;
                /** the folder a build that is handed out (no mirrors) is put in: update, beside the server */
                dropFolder: string;
                /** every release newer than this server, newest first */
                changes: { version: string; released: string; desc: string }[];
                /** this server's own notes, from the RELEASE_NOTES.md beside it: the running version's first, then the earlier ones; no gateway is asked */
                notes: { version: string; released: string; desc: string }[];
                /** this server can download and apply the update itself */
                canApply: boolean;
                /** why not, "" when it can */
                whyNot: string;
                /** downloaded, checked and waiting for "Restart to update" */
                staged: { version: string } | null;
                /** the last update this install applied, or failed to */
                last: { ok: boolean; from: string; to: string; at: string; replaced: number; removed: number; message: string; log: string } | null;
                /** the list's plain links while it has no releases */
                legacyUrls: { title: string; url: string }[];
            }
        }
    },
    /**
     * Downloads, checks and stages the newest build for this server (a job)
     */
    downloadServerUpdate: {
        request: {
            type: "downloadServerUpdate",
            id: id,
            payload: {
                /** Delete the update's zip once it is installed (kept when false) */
                deleteAfter: boolean
            }
        },
        response: {
            type: "downloadServerUpdate",
            id: id,
            payload: {
                jobId: number,
                status: string,
                progress: number
            }
        }
    },
    /**
     * Deletes the staged update
     */
    discardServerUpdate: {
        request: {
            type: "discardServerUpdate",
            id: id,
            payload: any
        },
        response: {
            type: "discardServerUpdate",
            id: id,
            payload: {
                success: boolean
            }
        }
    },
    /**
     * Stops the server so its launcher applies the staged update and starts it again
     */
    restartToUpdate: {
        request: {
            type: "restartToUpdate",
            id: id,
            payload: any
        },
        response: {
            type: "restartToUpdate",
            id: id,
            payload: {
                success: boolean,
                message: string
            }
        }
    },
    /**
     * The Getting started list on Home and the Guide page: which setup steps the server sees done,
     * and its USER_GUIDE.md as markdown (left out when asked with guide false)
     */
    getSetupGuide:{
        request: {
            type: "getSetupGuide",
            id: id,
            payload?: {
                /**
                 * False leaves the guide's text out of the answer
                 */
                guide?: boolean
            }
        },
        response: {
            type: "getSetupGuide",
            id: id,
            payload: {
                /**
                 * Return only. The version the server runs
                 */
                version: "GL" | "JP",
                /**
                 * Return only. Each setup step, done or not
                 */
                steps: {
                    assets: boolean,
                    patch: boolean,
                    player: boolean,
                    account: boolean
                },
                /**
                 * Return only. Whether the panel's password is still the default (the password itself is never sent)
                 */
                default_password: boolean,
                /**
                 * Return only. The guide as markdown, "" when there is none or it was not asked for
                 */
                guide: string
            }
        }
    },
    /**
     * The game clients the dffoo_gateway list (clients.json) offers, every version and OS,
     * each with its browser download links. The server downloads nothing
     */
    getClients:{
        request: {
            type: "getClients",
            id: id,
            payload: any
        },
        response: {
            type: "getClients",
            id: id,
            payload: {
                /**
                 * Return only. False when there is no list at all (the gateway never answered)
                 */
                success: boolean,
                /**
                 * Return only. The version the server runs
                 */
                version: "GL" | "JP",
                /**
                 * Return only. Why there is nothing, "" on success
                 */
                message: string,
                clients: {
                    game_version: "GL" | "JP";
                    os: "Android" | "iOS";
                    client_version: string;
                    label: string;
                    /** plain text, line breaks kept */
                    desc: string;
                    /** bytes, 0 when unknown */
                    size: number;
                    sha256: string;
                    added: string;
                    /** GitHub, Mega, Google Drive, then any other */
                    mirrors: { key: string; name: string; url: string }[];
                }[]
            }
        }
    },
    /**
     * A beta build's invite key: whether one is needed. Only a beta build answers it (any other
     * answers "Unknown action", and the panel shows nothing)
     */
    betaState:{
        request: {
            type: "betaState",
            id: id,
            payload: any
        },
        response: {
            type: "betaState",
            id: id,
            payload: {
                /** the build names a report relay, so it needs a key */
                required: boolean,
                /** the key is in (or none is needed) */
                registered: boolean,
                /** the name the key was handed out under, "" when none */
                name: string,
                /** the terminal is asking for the key too */
                terminal: boolean
            }
        }
    },
    /**
     * A beta build's invite key, typed on the panel. Accepted, the server restarts into the full
     * game server once it has answered
     */
    betaKey:{
        request: {
            type: "betaKey",
            id: id,
            payload: { key: string }
        },
        response: {
            type: "betaKey",
            id: id,
            payload: {
                ok: boolean,
                /** the relay could not be reached: worth another try */
                offline: boolean,
                /** why not, or the relay's note */
                msg: string,
                /** the name the key was handed out under */
                name: string
            }
        }
    },
    /**
     * Deletes non-active log files
     */
    purgeLogs:{
        request: {
            type: "purgeLogs",
            id: id,
            payload: any
        },
        response: {
            type: "purgeLogs",
            id: id,
            payload: {
                success: boolean
            }
        }
    }
}

/**
 * Basic message types
 */
export type RequestType = keyof RequestMap;