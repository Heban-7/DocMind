"""The one-command starter: the website's packages are installed again when an update changes them."""

import json

import run_dev


def _site(tmp_path, monkeypatch, wanted, installed):
    (tmp_path / "node_modules").mkdir()
    (tmp_path / "package-lock.json").write_text(json.dumps({"packages": {"": {"name": "site"}, **wanted}}))
    if installed is not None:
        (tmp_path / "node_modules" / ".package-lock.json").write_text(json.dumps({"packages": installed}))
    monkeypatch.setattr(run_dev, "FRONTEND", tmp_path)


def test_packages_are_current_when_every_needed_one_is_installed(tmp_path, monkeypatch):
    wanted = {
        "node_modules/next": {"version": "16.5.3"},
        "node_modules/@next/swc-win32-x64-msvc": {"version": "16.5.3", "optional": True},
    }
    _site(tmp_path, monkeypatch, wanted, {"node_modules/next": {"version": "16.5.3"}})
    assert run_dev.site_packages_current()


def test_an_older_a_missing_and_a_never_installed_package_are_noticed(tmp_path, monkeypatch):
    wanted = {"node_modules/next": {"version": "16.5.3"}, "node_modules/react": {"version": "19.2.4"}}
    for i, installed in enumerate([
        {"node_modules/next": {"version": "16.2.12"}, "node_modules/react": {"version": "19.2.4"}},
        {"node_modules/next": {"version": "16.5.3"}},
        None,
    ]):
        folder = tmp_path / str(i)
        folder.mkdir()
        _site(folder, monkeypatch, wanted, installed)
        assert not run_dev.site_packages_current()
