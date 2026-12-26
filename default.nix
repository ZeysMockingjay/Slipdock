with import <nixpkgs> {};
stdenv.mkDerivation {
    name = "slipdock";
    buildInputs = [ gnumake glib sassc ];
}
