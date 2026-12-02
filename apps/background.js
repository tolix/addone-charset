const RESET_ENCODING = [['default', 'По умолчанию / сброс']];
// Префикс для временного хранения кодировки конкретной вкладки
const ENCODING_PREFIX = 'FE_ENCODING_PREFIX_';

const Storage = {
    getItem: async function (key) {
        let object = await chrome.storage.local.get([key]) ?? [];
        return object?.[key];
    },
    removeItem: async function (key) {
        await chrome.storage.local.remove([key])
    },
    setItem: async function (key, value) {
        await chrome.storage.local.set({[key]: value})
    }
};

const PageEncoding = (() => {

    let contextMenuId = null;

    // Кодировки по умолчанию
    const SystemCharsetList = [
        ['UTF-8', 'Юникод (UTF-8)'],
        ['Windows-1251', 'Кириллица (Windows)'],
        ['Windows-1252', 'Западноевропейский (Windows)'],
        ['ansi', 'ANSI (Windows-1252)']
    ];

    // Коды старого списка по умолчанию (20 кодировок) — нужен для однократного обновления
    const LEGACY_CHARSET_CODES = [
        'UTF-8', 'GBK', 'GB3212', 'GB18030', 'Big5', 'UTF-16LE', 'EUC-KR', 'Shift_JIS',
        'EUC-JP', 'ISO-2022-JP', 'Windows-874', 'Windows-1254', 'ISO-8859-7',
        'Windows-1253', 'Windows-1252', 'ISO-8859-15', 'Macintosh', 'Windows-1258',
        'ISO-8859-2', 'Windows-1250'
    ];

    // Соответствие кодировок и пунктов меню
    let menuMap = {};

    /**
     * Создание контекстного меню
     */
    const createMenu = async () => {

        contextMenuId = chrome.contextMenus.create({
            id: "addone-charset",
            title: "Кодировка страницы",
            contexts: ['all'],
            documentUrlPatterns: ['http://*/*', 'https://*/*', 'file://*/*']
        });

        chrome.contextMenus.create({
            id: "addone-charset.all",
            contexts: ["all"],
            title: 'Определить кодировку текущей страницы',
            parentId: contextMenuId,
        });
        chrome.contextMenus.create({
            id: "addone-charset.separator",
            type: 'separator',
            parentId: contextMenuId
        });

        // Если на странице настроек выбрали другие кодировки, используем их
        let encodingList = Array.from(SystemCharsetList);
        let customCharsets = await Storage.getItem('fh-charset-customs') || '[]';
        let customEncodings = JSON.parse(customCharsets);
        let migrationDone = await Storage.getItem('fh-charset-defaults-v2');

        // Старый список по умолчанию заменяем новым, но пользовательский список сохраняем
        let isLegacyDefaults = customEncodings?.length === LEGACY_CHARSET_CODES.length &&
            customEncodings.every((item, i) => {
                let code = item?.[0]?.toUpperCase();
                let legacy = LEGACY_CHARSET_CODES[i].toUpperCase();
                return code === legacy || (legacy === 'GB3212' && code === 'GB2312');
            });

        if (!customEncodings?.length || (!migrationDone && isLegacyDefaults)) {
            encodingList = SystemCharsetList;
            await Storage.setItem('fh-charset-customs', JSON.stringify(SystemCharsetList));
        } else {
            encodingList = customEncodings;
        }
        if (!migrationDone) {
            await Storage.setItem('fh-charset-defaults-v2', true);
        }

        RESET_ENCODING.concat(encodingList).forEach((item) => {
            menuMap[item[0].toUpperCase()] = chrome.contextMenus.create({
                id: `addone-charset.menu.${item[0]}`,
                type: "radio",
                contexts: ["all"],
                title: item[0] === RESET_ENCODING[0][0] ? RESET_ENCODING[0][1] : `${item[1]}`,
                checked: false,
                parentId: contextMenuId,
            });
        });

    };

    /**
     * Обновление выбранного пункта меню
     * @param tabId
     */
    const updateMenu = async (tabId) => {

        let encoding = await Storage.getItem(ENCODING_PREFIX + tabId) || '';
        let menuId = menuMap[encoding.toUpperCase()];

        Object.keys(menuMap).forEach(menu => {
            chrome.contextMenus.update(menuMap[menu], {
                checked: menuMap[menu] === menuId
            });
        });

    };

    const ruleId = 123432;
    /**
     * Подмена заголовка Content-Type в ответе через declarativeNetRequest
     */
    const addOnlineSiteEncodingListener = async (contentType, tabId, callback) => {
        let tabEncoding = await Storage.getItem(ENCODING_PREFIX + tabId);
        const resourceTypes = [
            "main_frame", "sub_frame"
        ];
        contentType = (!contentType || !`${contentType}`.trim().length) ? 'text/plain' : contentType;

        if (tabEncoding) {
            const rules = {
                removeRuleIds: [ruleId],
                addRules: [
                    {
                        id: ruleId,
                        priority: 1,
                        condition: {
                            tabIds: [tabId],
                            urlFilter: "*",
                            resourceTypes: resourceTypes
                        },
                        action: {
                            type: "modifyHeaders",
                            responseHeaders: [{
                                header: "Content-Type",
                                operation: "set",
                                value: `${contentType}; charset=${tabEncoding}`
                            }],
                        }
                    }
                ],
            };
            chrome.declarativeNetRequest.updateSessionRules(rules, () => {
                if (chrome.runtime.lastError) {
                    console.error(chrome.runtime.lastError);
                }
            });
        } else {
            await chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: [ruleId],
            });
        }

        callback && callback();
    };

    chrome.runtime.onMessage.addListener(function (request, sender, callback) {
        if (request.type === 'fh-charset-update-menu') {
            // Пересоздаём меню в любом случае: после перезапуска service worker
            // contextMenuId сбрасывается, и без ответа отправляющий получал lastError
            chrome.contextMenus.removeAll(async () => {
                menuMap = {};
                await createMenu();
                callback && callback();
            });
            return true;
        }

        callback && callback();
        return true;
    });

    // Регистрируем слушатели вкладок один раз, а не при каждом выборе кодировки
    chrome.tabs.onRemoved.addListener((tabId) => {
        Storage.removeItem(ENCODING_PREFIX + tabId);
    });
    chrome.tabs.onActivated.addListener((activeInfo) => {
        if (Object.keys(menuMap).length) {
            updateMenu(activeInfo.tabId);
        }
    });

    return {
        addOnlineSiteEncodingListener,
        createMenu
    };

})();

chrome.runtime.onInstalled.addListener(async () => {
    await PageEncoding.createMenu();
});

chrome.contextMenus.onClicked.addListener(async function (info, tab) {
    let menuItemId = info?.menuItemId;
    if (menuItemId === "addone-charset.all") {
        await chrome.scripting.executeScript({
            target: {tabId: tab.id},
            func: () => {
                alert(`Кодировка текущей страницы: ${document.charset}`)
            }
        });
        return;
    }

    let result = await chrome.scripting.executeScript({
        target: {tabId: tab.id},
        func: () => {
            return document.contentType
        },
        injectImmediately: false,
        world: 'MAIN'
    });
    let contentType = result?.[0]?.result;

    let targetEncoding = (() => {
        let menus = menuItemId.split('.');
        return menus[menus.length - 1]
    })();

    if (!info.wasChecked || targetEncoding === RESET_ENCODING[0][0]) {
        if (targetEncoding === RESET_ENCODING[0][0]) {
            await Storage.removeItem(ENCODING_PREFIX + tab.id);
        } else {
            await Storage.setItem(ENCODING_PREFIX + tab.id, targetEncoding);
        }
        await PageEncoding.addOnlineSiteEncodingListener(contentType, tab.id, () => {
            chrome.tabs.reload(tab.id, {
                bypassCache: true
            });
        });
    }
});
