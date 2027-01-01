export {}; // makes this file a module

// Return to the page with the filters that led here.
if (document.referrer) {
  const from = new URL(document.referrer);
  const back = document.querySelector<HTMLAnchorElement>("#back")!;
  const names: Record<string, string> = { "/": "the map", "/delays/": "time delays", "/statistics/": "statistics" };
  if (from.origin === location.origin && from.pathname in names) {
    back.href = from.href;
    back.textContent = `Back to ${names[from.pathname]}`;
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  button.addEventListener("click", async () => {
    const label = button.textContent;
    try {
      await navigator.clipboard.writeText(button.dataset.copy!);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy failed";
    }
    setTimeout(() => (button.textContent = label), 1500);
  });
}

const opener = document.querySelector<HTMLButtonElement>("#aladin")!;
const sky = document.querySelector<HTMLDivElement>("#sky")!;
const status = document.querySelector("#aladin-status")!;

opener.addEventListener("click", async () => {
  opener.disabled = true;
  status.textContent = "Loading…";
  const view = document.createElement("div");
  view.style.cssText = "width:100%;height:100%";
  try {
    const { default: A } = await import("aladin-lite");
    await A.init;
    const { ra, dec, fov, components } = sky.dataset;
    sky.replaceChildren(view);
    const aladin = A.aladin(view, {
      survey: "CDS/P/PanSTARRS/DR1/color-i-r-g",
      target: `${ra} ${dec}`,
      cooFrame: "ICRSd",
    });
    // Aladin Lite resizes itself after creation and loses an earlier field of view.
    await new Promise((resolve) => setTimeout(resolve, 300));
    aladin.setFoV(Number(fov) / 3600);
    const markers = A.catalog({ name: "Components", sourceSize: 10, color: "orange", displayLabel: true, labelColumn: "label", labelColor: "orange" });
    aladin.addCatalog(markers);
    markers.addSources(
      JSON.parse(components!).map((c: { label: string; ra: number; dec: number }) => A.source(c.ra, c.dec, { label: c.label })),
    );
    status.textContent = "";
    opener.hidden = true;
    document.querySelector("#sky-caption")!.textContent = "Interactive view: Pan-STARRS DR1. Use the layers button to change the survey.";
  } catch (error) {
    console.error(error);
    status.textContent = "The interactive view is not available.";
    opener.disabled = false;
  }
});
