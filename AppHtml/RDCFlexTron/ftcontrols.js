/* RDCFlexTron - the client half of the library's web controls.

   rdcft.FTWebButton draws a cFTWebButton (AppSrc/cFTWebButton.pkg), rdcft.FTHtmlPage a cFTHtmlPage
   (AppSrc/cFTHtmlPage.pkg), rdcft.FTWebList a cFTWebList (AppSrc/cFTWebList.pkg). Every FT host page loads
   this file after the framework's own df-min.js (cFTThemeHost_mixin, OnDefineScriptIncludes), so the
   framework's classes exist when it runs. On a page without the framework it does nothing.

   The framework draws the button exactly as it always does. df.WebButton writes its caption as
   escaped TEXT and replaces the button's whole content whenever the caption changes, so this class
   puts the glyph back in front of the caption after every draw and every caption change, and applies
   the font the object asks for. */
(function () {
    "use strict";
    var df = window.df;
    var rdcft;
    if (!df || !df.WebButton || !df.WebHtmlBox || !df.WebList) {
        return;
    }
    rdcft = window.rdcft = window.rdcft || {};

    rdcft.FTWebButton = class extends df.WebButton {
        constructor(sName, oParent) {
            super(sName, oParent);
            this.prop(df.tString, "psGlyphHtml", "");
            this.prop(df.tString, "psFontFamily", "");
            this.prop(df.tInt, "piFontSize", 0);
            this.prop(df.tBool, "pbBold", false);
        }

        afterRender() {
            super.afterRender();
            this.ftDress();
        }

        // The framework calls a setter BEFORE it stores the new value, so each one stores it first.
        set_psCaption(sVal) {
            super.set_psCaption(sVal);
            this.ftDress();
        }

        set_psGlyphHtml(sVal) {
            this.psGlyphHtml = sVal;
            this.ftDress();
            this.sizeChanged();
        }

        set_psFontFamily(sVal) {
            this.psFontFamily = sVal;
            this.ftDress();
            this.sizeChanged();
        }

        set_piFontSize(iVal) {
            this.piFontSize = iVal;
            this.ftDress();
            this.sizeChanged();
        }

        set_pbBold(bVal) {
            this.pbBold = bVal;
            this.ftDress();
        }

        // The glyph in front of the caption, and the font. The <button> is _eControl.
        ftDress() {
            var eBtn = this._eControl;
            var eOld;
            var eGlyph;
            if (!eBtn) {
                return;
            }
            eOld = eBtn.querySelector("span.ftglyph");
            if (eOld) {
                eBtn.removeChild(eOld);
            }
            if (this.psGlyphHtml) {
                eGlyph = document.createElement("span");
                eGlyph.className = "ftglyph";
                eGlyph.innerHTML = this.psGlyphHtml;
                eBtn.insertBefore(eGlyph, eBtn.firstChild);
            }
            eBtn.style.fontFamily = this.psFontFamily || "";
            eBtn.style.fontSize = (this.piFontSize > 0) ? (this.piFontSize + "px") : "";
            eBtn.style.fontWeight = this.pbBold ? "600" : "";
        }
    };

    /* The framework's HTML box, with the page's title in the control's own label (psLabel). The label is
       written as escaped TEXT, and rewritten whenever the title changes, so a title picture that is an
       IMAGE FILE (psTitleIconHtml) is put back in front of the title after every draw and every title
       change. A glyph is a class instead (ftglyphs.css) and needs nothing here. */
    rdcft.FTHtmlPage = class extends df.WebHtmlBox {
        constructor(sName, oParent) {
            super(sName, oParent);
            this.prop(df.tString, "psTitleIconHtml", "");
        }

        afterRender() {
            super.afterRender();
            this.ftTitle();
        }

        set_psLabel(sVal) {
            super.set_psLabel(sVal);
            this.ftTitle();
        }

        set_psTitleIconHtml(sVal) {
            this.psTitleIconHtml = sVal;
            this.ftTitle();
        }

        // The picture in front of the title. The label is _eLbl (df.WebBaseControl, when pbShowLabel).
        ftTitle() {
            var eLbl = this._eLbl;
            var eOld;
            var eIcon;
            if (!eLbl) {
                return;
            }
            eOld = eLbl.querySelector("span.fttitleicon");
            if (eOld) {
                eLbl.removeChild(eOld);
            }
            if (this.psTitleIconHtml) {
                eIcon = document.createElement("span");
                eIcon.className = "fttitleicon";
                eIcon.innerHTML = this.psTitleIconHtml;
                eLbl.insertBefore(eIcon, eLbl.firstChild);
            }
        }
    };

    /* The framework's list. A list stays empty until the server sends its rows, and the framework sends them
       only when asked - rows from code always, a bound list's whenever its data dictionary is not the host's
       own. So the first time the page draws the list, it asks: FTLoadRows, which sends GridRefresh. A page the
       host builds again asks again. */
    /* THE FOCUS GOES TO THE HOST AS IT MOVES (0.9.39, Nils 2026-11-19). A native toolbar's Find, Prompt or Clear
       asks the host which field has the focus, and the host knows only what the page's last call named - every
       call carries the name of the focused control (getFocusObjName), but moving the focus makes no call. So
       after a click or a Tab into another field the toolbar still acted on the field before it. Here each change
       of focus to another control sends one call of its own, FTFocusSync on the host (cFTDbLocalWebControlHost),
       which has nothing to do: the call itself brings the name. Both FT hosts publish it (cFTThemeHost_mixin), and
       only an FT host's page loads this file. */
    if (df.WebApp && df.WebApp.prototype.objFocus && !df.WebApp.prototype._ftFocusSync) {
        var fObjFocus = df.WebApp.prototype.objFocus;
        df.WebApp.prototype._ftFocusSync = true;
        df.WebApp.prototype.objFocus = function (oObj) {
            var sName;
            fObjFocus.call(this, oObj);
            sName = this.getFocusObjName();
            if (sName && sName !== this._sFTFocusSent) {
                this._sFTFocusSent = sName;
                this.serverAction("FTFocusSync");
            }
        };
    }

    rdcft.FTWebList = class extends df.WebList {
        constructor(sName, oParent) {
            super(sName, oParent);
            this.prop(df.tBool, "pbFTLoadOnShow", false);
            this._bFTAsked = false;
        }

        afterRender() {
            super.afterRender();
            if (this.pbFTLoadOnShow && !this._bFTAsked) {
                this._bFTAsked = true;
                this.serverAction("FTLoadRows");
            }
        }
    };

    /* THE MONTH CALENDARS (cFTMonthCalendar, 0.9.40). A click on a day marks it - ftcal-sel, in every calendar on
       the page, so twelve months show one chosen day - at once, without a trip to the program, and tells the
       page's own scripts with the DOM event "ftcal-select" (detail: date "yyyy-mm-dd", cell). The program hears
       of the click too, through the box's OnDayClick, when the cell carries data-ServerOnClick (pbDayClick).
       rdcft.ftcalSelect(sDate) chooses a day from a page's script: it returns the day's cell, or null. */
    rdcft.ftcalSelect = function (sDate, oCell) {
        var aOld = document.querySelectorAll("td.ftcal-d.ftcal-sel");
        var aNew = document.querySelectorAll('td.ftcal-d[data-d="' + sDate + '"]');
        aOld.forEach(function (o) { o.classList.remove("ftcal-sel"); });
        aNew.forEach(function (o) { o.classList.add("ftcal-sel"); });
        oCell = oCell || aNew[0] || null;
        document.dispatchEvent(new CustomEvent("ftcal-select", { detail: { date: sDate, cell: oCell } }));
        return oCell;
    };
    document.addEventListener("click", function (oEvent) {
        var oCell = oEvent.target && oEvent.target.closest ? oEvent.target.closest("td.ftcal-d[data-d]") : null;
        if (oCell) {
            rdcft.ftcalSelect(oCell.getAttribute("data-d"), oCell);
        }
    });

    /* THE COPY MENU (cFTWebHtmlBox's pbCopyMenu, 0.9.42). The FlexTron host turns WebView2's own right-click menu
       off (pbAreDefaultContextMenusEnabled), so text in an HTML box could be selected but not copied with the
       mouse. Inside an element with the class ftcopy a right-click opens a small menu of the page's own - Copy,
       for the selection, and Select all, for the box's text - as a cTextEdit's menu, in the theme's colours and with
       Copy's glyph in front of it (0.9.44).
       Ctrl+A after a click in such a box selects its text alone, not the whole page. ftcontrols.css makes the
       selection show there: the Material theme hides it everywhere but in an input. */
    var oFTCopyMenu = null;
    var oFTCopyArea = null;

    function ftCopyArea(oNode) {
        if (oNode && oNode.nodeType !== 1) {
            oNode = oNode.parentElement;
        }
        return oNode && oNode.closest ? oNode.closest(".ftcopy") : null;
    }

    // The selection, when it lies in oArea and is not empty
    function ftCopyHasSelection(oArea) {
        var oSel = window.getSelection();
        return !!(oSel && oSel.rangeCount > 0 && !oSel.isCollapsed && oArea.contains(oSel.anchorNode) && oArea.contains(oSel.focusNode));
    }

    function ftCopySelectAll(oArea) {
        var oRange = document.createRange();
        var oSel = window.getSelection();
        oRange.selectNodeContents(oArea);
        oSel.removeAllRanges();
        oSel.addRange(oRange);
    }

    function ftCopyHideMenu() {
        if (oFTCopyMenu) {
            oFTCopyMenu.remove();
            oFTCopyMenu = null;
        }
    }

    // sGlyph: an ftglyphs.css name, or "" for an item without a glyph (its place is kept, so the captions line up)
    function ftCopyMenuItem(sGlyph, sCaption, sKeys, bEnabled, fAction) {
        var oItem = document.createElement("div");
        var oIcon = document.createElement("span");
        var oText = document.createElement("span");
        var oKeys = document.createElement("span");
        oItem.className = "ftcopymenu-item" + (bEnabled ? "" : " ftcopymenu-off");
        oIcon.className = "ftcopymenu-icon ftglyph" + (sGlyph ? " ftg-" + sGlyph : "");
        oText.className = "ftcopymenu-text";
        oText.textContent = sCaption;
        oKeys.className = "ftcopymenu-keys";
        oKeys.textContent = sKeys;
        oItem.appendChild(oIcon);
        oItem.appendChild(oText);
        oItem.appendChild(oKeys);
        // the selection stays: a press on the menu takes no focus and starts no new selection
        oItem.addEventListener("mousedown", function (oEvent) { oEvent.preventDefault(); });
        oItem.addEventListener("click", function () {
            if (bEnabled) {
                fAction();
            }
            ftCopyHideMenu();
        });
        return oItem;
    }

    function ftCopyShowMenu(oArea, iX, iY) {
        var bSelected = ftCopyHasSelection(oArea);
        var oRect;
        ftCopyHideMenu();
        oFTCopyMenu = document.createElement("div");
        oFTCopyMenu.className = "ftcopymenu";
        oFTCopyMenu.appendChild(ftCopyMenuItem("copy", "Copy", "Ctrl+C", bSelected, function () {
            document.execCommand("copy");
        }));
        oFTCopyMenu.appendChild(ftCopyMenuItem("", "Select all", "Ctrl+A", true, function () {
            ftCopySelectAll(oArea);
        }));
        oFTCopyMenu.addEventListener("contextmenu", function (oEvent) { oEvent.preventDefault(); });
        document.body.appendChild(oFTCopyMenu);
        // where the mouse is, kept inside the window
        oRect = oFTCopyMenu.getBoundingClientRect();
        oFTCopyMenu.style.left = Math.max(0, Math.min(iX, window.innerWidth - oRect.width - 2)) + "px";
        oFTCopyMenu.style.top = Math.max(0, Math.min(iY, window.innerHeight - oRect.height - 2)) + "px";
    }

    document.addEventListener("contextmenu", function (oEvent) {
        var oArea = ftCopyArea(oEvent.target);
        if (!oArea) {
            ftCopyHideMenu();
            return;
        }
        oEvent.preventDefault();
        oFTCopyArea = oArea;
        ftCopyShowMenu(oArea, oEvent.clientX, oEvent.clientY);
    }, true);

    document.addEventListener("mousedown", function (oEvent) {
        if (oFTCopyMenu && oFTCopyMenu.contains(oEvent.target)) {
            return;
        }
        ftCopyHideMenu();
        oFTCopyArea = ftCopyArea(oEvent.target);
    }, true);

    document.addEventListener("keydown", function (oEvent) {
        var oActive = document.activeElement;
        if (oEvent.key === "Escape") {
            ftCopyHideMenu();
            return;
        }
        // Ctrl+A in the box last clicked in - not while an input has the focus, where it selects that input's text
        if (oEvent.ctrlKey && !oEvent.altKey && (oEvent.key === "a" || oEvent.key === "A") && oFTCopyArea && document.contains(oFTCopyArea) &&
                !(oActive && (oActive.tagName === "INPUT" || oActive.tagName === "TEXTAREA" || oActive.isContentEditable))) {
            oEvent.preventDefault();
            ftCopyHideMenu();
            ftCopySelectAll(oFTCopyArea);
        }
    }, true);

    window.addEventListener("blur", ftCopyHideMenu);
    window.addEventListener("resize", ftCopyHideMenu);
    document.addEventListener("scroll", ftCopyHideMenu, true);
}());
