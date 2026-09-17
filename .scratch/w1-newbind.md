Scratch note: replacing per-element listeners in bind-chrome.ts with one
delegated click/contextmenu pair, because a control rendered by main.ts's repaint
could be clicked before bindAppFrame had bound it — the phone Sheets stop lost
its first click that way.
