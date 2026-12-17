from pathlib import Path
import shutil

TARGET = Path("src/app/wardrobe.tsx")

if not TARGET.exists():
    raise SystemExit(
        "ERROR: src/app/wardrobe.tsx was not found.\n"
        "Run this script from the frontend project root."
    )

text = TARGET.read_text(encoding="utf-8")


def replace_style(
    source: str,
    key: str,
    body: str,
    required: bool = False,
):
    markers = [
        f"\n  {key}: {{",
        f"\n{key}: {{",
    ]

    start = -1

    for candidate in markers:
        pos = source.find(candidate)

        if pos != -1:
            start = pos + 1
            break

    if start == -1:
        if required:
            raise RuntimeError(
                f"Required style '{key}' was not found."
            )

        return source, False

    brace_start = source.find("{", start)

    if brace_start == -1:
        raise RuntimeError(
            f"Could not parse style '{key}'."
        )

    depth = 0
    in_single = False
    in_double = False
    escaped = False
    end = -1

    for i in range(
        brace_start,
        len(source),
    ):
        ch = source[i]

        if escaped:
            escaped = False
            continue

        if ch == "\\":
            escaped = True
            continue

        if (
            ch == "'"
            and not in_double
        ):
            in_single = not in_single
            continue

        if (
            ch == '"'
            and not in_single
        ):
            in_double = not in_double
            continue

        if in_single or in_double:
            continue

        if ch == "{":
            depth += 1

        elif ch == "}":
            depth -= 1

            if depth == 0:
                end = i + 1
                break

    if end == -1:
        raise RuntimeError(
            f"Could not find end of style '{key}'."
        )

    replacement = (
        f"  {key}: {{\n"
        f"{body}\n"
        f"  }}"
    )

    return (
        source[:start]
        + replacement
        + source[end:],
        True,
    )


styles = {
    "grid": '''
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: 12,
    paddingBottom: 12,
''',

    "card": '''
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EEF0F3",

    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.055,
    shadowRadius: 10,
    elevation: 2,
''',

    "clothImage": '''
    width: "100%",
    height: 205,
    borderRadius: 16,
    resizeMode: "contain",
    backgroundColor: "#F8FAFC",
''',

    "imagePlaceholder": '''
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F1F5F9",
''',

    "name": '''
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    marginTop: 10,
    color: "#111827",
    letterSpacing: -0.2,
''',

    "type": '''
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    color: "#9CA3AF",
    marginTop: 3,
    marginBottom: 1,
''',

    "categoryScroll": '''
    flexGrow: 0,
    height: 58,
    marginTop: 6,
''',

    "categoryRow": '''
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    paddingRight: 16,
    gap: 8,
''',

    "category": '''
    minHeight: 36,
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
''',

    "activeCategory": '''
    backgroundColor: "#F48FB1",
    borderColor: "#F48FB1",
''',

    "categoryText": '''
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
''',

    "activeText": '''
    color: "#FFFFFF",
    fontWeight: "700",
''',
}


required = {
    "grid",
    "card",
    "clothImage",
    "name",
    "type",
}

changed = []

for key, body in styles.items():
    text, did_change = replace_style(
        text,
        key,
        body.strip("\n"),
        required=key in required,
    )

    if did_change:
        changed.append(key)


# Favorite button styles.
# Different versions of wardrobe.tsx have used
# slightly different names, so these are optional.

favorite_style = '''
    position: "absolute",
    top: 12,
    right: 12,

    width: 38,
    height: 38,

    borderRadius: 19,

    backgroundColor: "#FFFFFF",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    alignItems: "center",
    justifyContent: "center",

    zIndex: 5,

    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
'''

for alias in (
    "favoriteButton",
    "favoriteIconButton",
    "favoriteToggle",
):
    text, did_change = replace_style(
        text,
        alias,
        favorite_style.strip("\n"),
    )

    if did_change:
        changed.append(alias)


favorite_active_style = '''
    backgroundColor: "#EEF2FF",
    borderColor: "#C7D2FE",
'''

for alias in (
    "favoriteButtonActive",
    "favoriteIconButtonActive",
    "favoriteToggleActive",
):
    text, did_change = replace_style(
        text,
        alias,
        favorite_active_style.strip("\n"),
    )

    if did_change:
        changed.append(alias)


# Keep duplicate-detection behavior,
# but make the highlight cleaner.

text, did_change = replace_style(
    text,
    "duplicateMatchCard",
    '''
    borderWidth: 1.5,
    borderColor: "#F59E0B",
    backgroundColor: "#FFFBEB",
'''.strip("\n"),
)

if did_change:
    changed.append(
        "duplicateMatchCard"
    )


text, did_change = replace_style(
    text,
    "duplicateSimilarityBadge",
    '''
    position: "absolute",
    top: 10,
    left: 10,

    zIndex: 6,

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 8,
    paddingVertical: 5,

    borderRadius: 999,

    backgroundColor: "#FEF3C7",

    borderWidth: 1,
    borderColor: "#FDE68A",
'''.strip("\n"),
)

if did_change:
    changed.append(
        "duplicateSimilarityBadge"
    )


backup = Path(
    "src/app/wardrobe.tsx.before-card-redesign"
)

if not backup.exists():
    shutil.copy2(
        TARGET,
        backup,
    )


TARGET.write_text(
    text,
    encoding="utf-8",
)


print()
print(
    "Wardrobe card redesign applied."
)
print(
    f"Updated: {TARGET}"
)
print(
    f"Backup:  {backup}"
)
print()

print("Changed styles:")

for key in changed:
    print(f"  - {key}")

print()
print(
    "Favorite logic, duplicate detection, "
    "navigation, upload logic and APIs "
    "were not changed."
)
