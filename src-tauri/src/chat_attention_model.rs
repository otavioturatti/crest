use std::time::{Duration, Instant};

pub(super) fn wechat_exe(name: &str) -> bool {
    name.eq_ignore_ascii_case("weixin.exe") || name.eq_ignore_ascii_case("wechat.exe")
}

pub(super) fn wechat_product(name: &str) -> bool {
    let name = name.trim();
    name.eq_ignore_ascii_case("weixin") || name.eq_ignore_ascii_case("wechat") || name == "微信"
}

pub(super) fn wechat_main(class: &str, title: &str, width: i32, height: i32) -> bool {
    if matches!(
        class,
        "WeChatMainWndForPC" | "WeixinMainWndForPC" | "mmui::MainWindow"
    ) {
        return true;
    }
    // Current Weixin uses the same Qt class for its main window and the much smaller sign-in window.
    let qt = class
        .strip_prefix("Qt")
        .and_then(|part| part.strip_suffix("QWindowIcon"));
    qt.is_some_and(|version| !version.is_empty() && version.bytes().all(|b| b.is_ascii_digit()))
        && wechat_product(title)
        && width >= 500
        && height >= 350
}

#[derive(Default)]
pub(super) struct FlashBursts(Option<Instant>);

impl FlashBursts {
    /// The shell can deliver more flashes during the same request for attention. A quiet period starts a new burst.
    pub(super) fn first(&mut self, now: Instant) -> bool {
        let at = self.0.replace(now);
        at.is_none_or(|last| now.saturating_duration_since(last) >= Duration::from_millis(2500))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_flash_burst_ends_after_a_quiet_gap() {
        let mut bursts = FlashBursts::default();
        let at = Instant::now();
        assert!(bursts.first(at));
        assert!(!bursts.first(at + Duration::from_secs(1)));
        assert!(!bursts.first(at + Duration::from_secs(3)));
        assert!(bursts.first(at + Duration::from_secs(6)));
    }

    #[test]
    fn ignore_lookalike_apps_and_do_not_restore_a_small_sign_in_window() {
        assert!(wechat_exe("Weixin.EXE"));
        assert!(wechat_exe("WeChat.exe"));
        assert!(!wechat_exe("QQ.exe"));
        assert!(!wechat_product("WeCom"));
        assert!(!wechat_main("Qt6QWindowIcon", "WeChat", 310, 400));
        assert!(!wechat_main("Qt6QWindowIcon", "Other", 900, 620));
        assert!(wechat_main("Qt6QWindowIcon", "微信", 900, 620));
    }
}
