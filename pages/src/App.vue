<template>
  <div id="app">
    <div class="wrapper" id="pageContainer">
      <div class="panel panel-default mod-header">
        <div class="panel-heading">
          <h3 class="panel-title">
            <span class="x-a-high">Настройка кодировок</span>
            <span class="x-btns">
                        <button class="btn btn-sm btn-success" @click="saveCharset">Сохранить</button>
                        <button class="btn btn-sm btn-danger" @click="resetCharset">Сбросить по умолчанию</button>
              </span>
            <span class="ui-fl-r x-cur-version"><b>Текущая версия</b><i>v{{ manifest.version }}</i></span>
          </h3>
        </div>
      </div>

      <div class="panel-body mod-content">

        <div class="row">

          <div class="x-tips">Подсказка: отметьте кодировки в списке ниже, чтобы настроить своё контекстное меню!</div>

          <table class="table table-bordered table-responsive table-hover">
            <thead>
            <tr>
              <th class="x-op">
                <label><input type="checkbox" name="selectAll" ref="selectAll"
                              @click="toggleAll($event.target.checked)">Выбрать все</label>
              </th>
              <th>Название кодировки</th>
              <th>Обозначение</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="charset in charsetList" @click="selectCharset(charset[1])">
              <td class="x-op"><input type="checkbox" name="charsets" :id="charset[1]" :value="charset[1]"
                                      @click="selectCharset(false,$event)"
                                      :checked="customCharset.includes(charset[1].toLowerCase())"></td>
              <td class="x-charset">{{ charset[0] }}</td>
              <td class="x-value">{{ charset[1] }}</td>
            </tr>
            </tbody>
          </table>

        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'app',
  data: () => {
    return {
      manifest: {},
      charsetList: [],
      customCharset: []
    };
  },

  created:  function () {
     this.init();
    this.$nextTick(this.selectCharset)
  },

  methods: {

    getItem: async function (key) {
      let object = await chrome.storage.local.get([key]) || [];
      if (object) {
        return object[key] || [];
      }

      return [];
    },
    removeItem: async function (key) {
      await chrome.storage.local.remove([key])
    },
    setItem: async function (key, value) {
      await chrome.storage.local.set({[key]: value})
    },

    toggleAll(selected) {
      Array.from(document.querySelectorAll('input[name="charsets"]')).map(checkbox => {
        checkbox.checked = selected;
      });
    },

    getSelectedCharsets() {
      return Array.from(document.querySelectorAll('input[name="charsets"]')).filter(checkbox => checkbox.checked);
    },

    selectCharset(charsetId, event) {
      if (charsetId) {
        document.getElementById(charsetId).click();
      } else if (event) {
        event.stopPropagation();
      }

      let selectedItems = this.getSelectedCharsets();
      if (selectedItems.length === this.charsetList.length) {
        this.$refs.selectAll.indeterminate = false;
        this.$refs.selectAll.checked = true;
      } else if (selectedItems.length === 0) {
        this.$refs.selectAll.indeterminate = false;
        this.$refs.selectAll.checked = false;
      } else {
        this.$refs.selectAll.indeterminate = true;
      }
    },

    updateMenu(callback) {
      chrome.runtime.sendMessage({
        type: 'fh-charset-update-menu'
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error(chrome.runtime.lastError);
        }
        callback && callback(response);
      });
    },

    async resetCharset() {
      await this.removeItem('fh-charset-customs');

      this.updateMenu(() => {
        alert('Готово: настройки сброшены к значениям по умолчанию!');
        location.reload(true);
      });
    },

    async saveCharset() {
      let selectedItems = this.getSelectedCharsets().map(checkbox =>
          [checkbox.value, checkbox.parentNode.parentNode.querySelector('td.x-charset').textContent]);
      await this.setItem('fh-charset-customs', JSON.stringify(selectedItems));

      this.updateMenu(() => {
        alert('Настройки сохранены! Список кодировок в контекстном меню обновлён.');
      });
    },

    async init() {
      let customEncodings = JSON.parse(await this.getItem('fh-charset-customs') || '[]');
      if (customEncodings && customEncodings.length) {
        this.customCharset = customEncodings.map(charset => charset[0].toLowerCase());
      }

      this.charsetList = [
        ["Арабский (ASMO 708)", "ASMO-708"],
        ["Арабский (DOS)", "DOS-720"],
        ["Арабский (ISO)", "iso-8859-6"],
        ["Арабский (Mac)", "x-mac-arabic"],
        ["Арабский (Windows)", "windows-1256"],
        ["Балтийский (DOS)", "ibm775"],
        ["Балтийский (ISO)", "iso-8859-4"],
        ["Балтийский (Windows)", "windows-1257"],
        ["Центральноевропейский (DOS)", "ibm852"],
        ["Центральноевропейский (ISO)", "iso-8859-2"],
        ["Центральноевропейский (Mac)", "x-mac-ce"],
        ["Центральноевропейский (Windows)", "windows-1250"],
        ["Китайский государственный стандарт", "gb18030"],
        ["Китайский упрощённый (EUC)", "EUC-CN"],
        ["Китайский упрощённый (GB2312)", "gb2312"],
        ["Китайский упрощённый (GB18030)", "gb18030"],
        ["Китайский упрощённый (HZ)", "hz-gb-2312"],
        ["Китайский упрощённый (Mac)", "x-mac-chinesesimp"],
        ["Китайский традиционный (Big5)", "big5"],
        ["Китайский традиционный (CNS)", "x-Chinese-CNS"],
        ["Китайский традиционный (Eten)", "x-Chinese-Eten"],
        ["Китайский традиционный (Mac)", "x-mac-chinesetrad"],
        ["Кириллица (DOS)", "cp866"],
        ["Кириллица (ISO)", "iso-8859-5"],
        ["Кириллица (KOI8-R)", "koi8-r"],
        ["Кириллица (KOI8-U)", "koi8-u"],
        ["Кириллица (Mac)", "x-mac-cyrillic"],
        ["Кириллица (Windows)", "windows-1251"],
        ["Европейский (Europa)", "x-Europa"],
        ["Немецкий (IA5)", "x-IA5-German"],
        ["Греческий (DOS)", "ibm737"],
        ["Греческий (ISO)", "iso-8859-7"],
        ["Греческий (Mac)", "x-mac-greek"],
        ["Греческий (Windows)", "windows-1253"],
        ["Современный греческий (DOS)", "ibm869"],
        ["Иврит (DOS)", "DOS-862"],
        ["Иврит (ISO-логический)", "iso-8859-8-i"],
        ["Иврит (ISO-визуальный)", "iso-8859-8"],
        ["Иврит (Mac)", "x-mac-hebrew"],
        ["Иврит (Windows)", "windows-1255"],
        ["IBM EBCDIC (арабский)", "x-EBCDIC-Arabic"],
        ["IBM EBCDIC (кириллица, русский)", "x-EBCDIC-CyrillicRussian"],
        ["IBM EBCDIC (болгарский)", "x-EBCDIC-CyrillicSerbianBulgarian"],
        ["IBM EBCDIC (датско-норвежский)", "x-EBCDIC-DenmarkNorway"],
        ["IBM EBCDIC (датско-норвежский, Европа)", "x-ebcdic-denmarknorway-euro"],
        ["IBM EBCDIC (финско-шведский)", "x-EBCDIC-FinlandSweden"],
        ["IBM EBCDIC (финско-шведский, Европа)", "x-ebcdic-finlandsweden-euro"],
        ["IBM EBCDIC (французский, Европа)", "x-ebcdic-france-euro"],
        ["IBM EBCDIC (немецкий)", "x-EBCDIC-Germany"],
        ["IBM EBCDIC (немецкий, Европа)", "x-ebcdic-germany-euro"],
        ["IBM EBCDIC (современный греческий)", "x-EBCDIC-GreekModern"],
        ["IBM EBCDIC (греческий)", "x-EBCDIC-Greek"],
        ["IBM EBCDIC (иврит)", "x-EBCDIC-Hebrew"],
        ["IBM EBCDIC (исландский)", "x-EBCDIC-Icelandic"],
        ["IBM EBCDIC (исландский, Европа)", "x-ebcdic-icelandic-euro"],
        ["IBM EBCDIC (международный, Европа)", "x-ebcdic-international-euro"],
        ["IBM EBCDIC (итальянский)", "x-EBCDIC-Italy"],
        ["IBM EBCDIC (итальянский, Европа)", "x-ebcdic-italy-euro"],
        ["IBM EBCDIC (японский и катакана)", "x-EBCDIC-JapaneseAndKana"],
        ["IBM EBCDIC (японский и латиница)", "x-EBCDIC-JapaneseAndJapaneseLatin"],
        ["IBM EBCDIC (японский и США/Канада)", "x-EBCDIC-JapaneseAndUSCanada"],
        ["IBM EBCDIC (японская катакана)", "x-EBCDIC-JapaneseKatakana"],
        ["IBM EBCDIC (корейский и расширенный)", "x-EBCDIC-KoreanAndKoreanExtended"],
        ["IBM EBCDIC (корейский расширенный)", "x-EBCDIC-KoreanExtended"],
        ["IBM EBCDIC (многоязычный латинский-2)", "CP870"],
        ["IBM EBCDIC (китайский упрощённый)", "x-EBCDIC-SimplifiedChinese"],
        ["IBM EBCDIC (испанский)", "X-EBCDIC-Spain"],
        ["IBM EBCDIC (испанский, Европа)", "x-ebcdic-spain-euro"],
        ["IBM EBCDIC (тайский)", "x-EBCDIC-Thai"],
        ["IBM EBCDIC (китайский традиционный)", "x-EBCDIC-TraditionalChinese"],
        ["IBM EBCDIC (турецкий латинский-5)", "CP1026"],
        ["IBM EBCDIC (турецкий)", "x-EBCDIC-Turkish"],
        ["IBM EBCDIC (британский)", "x-EBCDIC-UK"],
        ["IBM EBCDIC (британский, Европа)", "x-ebcdic-uk-euro"],
        ["IBM EBCDIC (США-Канада)", "ebcdic-cp-us"],
        ["IBM EBCDIC (США-Канада, Европа)", "x-ebcdic-cp-us-euro"],
        ["Исландский (DOS)", "ibm861"],
        ["Исландский (Mac)", "x-mac-icelandic"],
        ["ISCII ассамский", "x-iscii-as"],
        ["ISCII бенгальский", "x-iscii-be"],
        ["ISCII санскрит", "x-iscii-de"],
        ["ISCII гуджарати", "x-iscii-gu"],
        ["ISCII каннада", "x-iscii-ka"],
        ["ISCII малаялам", "x-iscii-ma"],
        ["ISCII ория", "x-iscii-or"],
        ["ISCII пенджаби", "x-iscii-pa"],
        ["ISCII тамильский", "x-iscii-ta"],
        ["ISCII телугу", "x-iscii-te"],
        ["Японский (EUC)", "euc-jp"],
        ["Японский (JIS)", "iso-2022-jp"],
        ["Японский (JIS, 1-байтовая катакана)", "csISO2022JP"],
        ["Японский (Mac)", "x-mac-japanese"],
        ["Японский (Shift-JIS)", "shift_jis"],
        ["Корейский", "ks_c_5601-1987"],
        ["Корейский (EUC)", "euc-kr"],
        ["Корейский (ISO)", "iso-2022-kr"],
        ["Корейский (Johab)", "Johab"],
        ["Корейский (Mac)", "x-mac-korean"],
        ["Latin 3 (ISO)", "iso-8859-3"],
        ["Latin 9 (ISO)", "iso-8859-15"],
        ["Норвежский (IA5)", "x-IA5-Norwegian"],
        ["OEM США", "IBM437"],
        ["Шведский (IA5)", "x-IA5-Swedish"],
        ["Тайский (Windows)", "windows-874"],
        ["Турецкий (DOS)", "ibm857"],
        ["Турецкий (ISO)", "iso-8859-9"],
        ["Турецкий (Mac)", "x-mac-turkish"],
        ["Турецкий (Windows)", "windows-1254"],
        ["Юникод", "unicode"],
        ["Юникод (Big-Endian)", "unicodeFFFE"],
        ["Юникод (UTF-7)", "utf-7"],
        ["Юникод (UTF-8)", "utf-8"],
        ["US-ASCII", "us-ascii"],
        ["Вьетнамский (Windows)", "windows-1258"],
        ["Западноевропейский (DOS)", "ibm850"],
        ["Западноевропейский (IA5)", "x-IA5"],
        ["Западноевропейский (ISO)", "iso-8859-1"],
        ["Западноевропейский (Mac)", "macintosh"],
        ["Западноевропейский (Windows)", "Windows-1252"],
        ["ANSI (Windows-1252)", "ansi"]
      ];
      this.manifest = chrome.runtime.getManifest();
    },
  },
}
</script>

<style scoped>
</style>
