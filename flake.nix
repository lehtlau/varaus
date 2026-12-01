{
  description = "Java, TypeScript fullstack app with Playwright tests";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    {
      nixpkgs,
      flake-utils,
      ...
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs {
          inherit system;
        };

        # `xvfb-run` lets the Playwright end-to-end tests drive the packaged
        # app on machines with no desktop session (CI, a headless shell).
        frontend = with pkgs; [
          nodejs_24
          yarn-berry_3
          tsx
          xvfb-run
        ];
        backend = with pkgs; [
          jdk25
          gradle
        ];
        playwright = pkgs.playwright-driver;
      in
      {
        devShells.default = pkgs.mkShell {
          name = "java-react-dev";

          buildInputs = frontend ++ backend;

          PLAYWRIGHT_BROWSERS_PATH = "${playwright.browsers}";
          PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
          PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = "true";

          shellHook = ''
            echo "Node: $(node --version)"
            echo "Playwright: ${playwright.version} (browsers from nixpkgs)"
          '';
        };
      }
    );
}
