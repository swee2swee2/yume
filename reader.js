(() => {
  const dialog = document.querySelector(".note-dialog");
  const noteTitle = dialog.querySelector("h2");
  const noteContext = dialog.querySelector(".note-context");
  const noteContent = dialog.querySelector(".note-content");
  const closeButton = dialog.querySelector("button");
  const contents = document.querySelector(".quick-toc");
  const options = document.querySelector(".reader-options");
  const writingChoices = [...options.querySelectorAll("input")];
  const root = document.documentElement;
  const writingKey = "yumeutsutsu.writing";
  const chapters = [...document.querySelectorAll(".chapter")];
  const chapterLinks = [...document.querySelectorAll(".quick-nav a, .rail-nav a")];
  const strips = [...document.querySelectorAll(".reading-strip")];
  const readerHeader = document.querySelector(".reader-header");
  const pageStep = .85;
  let origin;
  let currentChapter;
  let updatePending = false;

  function setWriting(mode) {
    root.dataset.writing = mode === "horizontal" ? "horizontal" : "vertical";
    for (const choice of writingChoices) choice.checked = choice.value === root.dataset.writing;
  }

  try {
    setWriting(localStorage.getItem(writingKey));
  } catch {
    setWriting("vertical");
  }
  options.hidden = false;

  function readingPosition() {
    const threshold = readerHeader.getBoundingClientRect().bottom;
    const chapter = chapters.find((item) => {
      const rect = item.getBoundingClientRect();
      return rect.bottom > threshold && rect.top < threshold + 80;
    });
    if (!chapter) return null;
    const strip = chapter.querySelector(".prose-strip");
    const windowBox = strip.getBoundingClientRect();
    const position = [...strip.querySelector(".prose").children].find((block) => {
      if (block.matches(".chapter-continuation, .prose-title")) return false;
      const box = block.getBoundingClientRect();
      return box.bottom > threshold && box.right > windowBox.left && box.left < windowBox.right;
    });
    return position ?? chapter;
  }

  options.addEventListener("change", (event) => {
    const position = readingPosition();
    setWriting(event.target.value);
    try {
      localStorage.setItem(writingKey, root.dataset.writing);
    } catch {
      // The selected mode still applies to the current page.
    }
    position?.scrollIntoView({ block: "start", inline: "start" });
    requestChapterUpdate();
  });

  function setupStrip(strip) {
    const tools = document.createElement("div");
    tools.className = "strip-tools";
    tools.hidden = true;
    tools.innerHTML = '<button type="button">左へ進む</button><progress max="1" value="0" aria-label="横スクロール位置"></progress><button type="button">右へ戻る</button>';
    strip.after(tools);
    const [forward, progress, back] = tools.children;

    function update() {
      const extent = strip.scrollWidth - strip.clientWidth;
      const scrollable = root.dataset.writing !== "horizontal" && strip.clientWidth > 0 && extent > 2;
      tools.hidden = !scrollable;
      strip.tabIndex = scrollable ? 0 : -1;
      if (!scrollable) return;
      const offset = -strip.scrollLeft;
      forward.setAttribute("aria-disabled", String(offset >= extent - 2));
      back.setAttribute("aria-disabled", String(offset <= 2));
      progress.value = Math.max(0, Math.min(1, offset / extent));
    }

    for (const [button, direction] of [[forward, -1], [back, 1]]) {
      button.addEventListener("click", () => {
        if (button.getAttribute("aria-disabled") === "true") return;
        strip.scrollLeft += direction * strip.clientWidth * pageStep;
      });
    }
    strip.addEventListener("scroll", update, { passive: true });
    strip.addEventListener("wheel", (event) => {
      if (tools.hidden || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const previous = strip.scrollLeft;
      const unit = [1, 20, strip.clientWidth][event.deltaMode] ?? 1;
      strip.scrollLeft -= event.deltaY * unit;
      if (previous !== strip.scrollLeft) event.preventDefault();
    }, { passive: false });
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    observer.observe(strip.firstElementChild);
    update();
  }

  for (const strip of strips) setupStrip(strip);

  function visibleReadingStrip() {
    const headerBottom = readerHeader.getBoundingClientRect().bottom;
    let best;
    let visibleHeight = 0;
    for (const strip of strips) {
      const { top, bottom } = strip.getBoundingClientRect();
      const visible = Math.min(bottom, window.innerHeight) - Math.max(top, headerBottom);
      if (visible > visibleHeight) {
        visibleHeight = visible;
        best = strip;
      }
    }
    return best;
  }

  function handleReadingKey(event) {
    const { key, target } = event;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (root.dataset.writing === "horizontal" || !(target instanceof Element)
        || target.closest("input, textarea, select, [contenteditable]")) return;
    if (!dialog.open && (contents.open || options.open || target.closest(".reader-header, .volume-end"))) return;

    const focused = target.closest(".reading-strip") ?? target.closest(".strip-tools")?.previousElementSibling;
    if (!focused && (key === "Home" || key === "End")) return;
    const strip = focused ?? (dialog.open ? dialog.querySelector(".note-strip") : visibleReadingStrip());
    if (!strip) return;

    const extent = strip.scrollWidth - strip.clientWidth;
    const position = strip.scrollLeft;
    if (key === "ArrowLeft" && position <= -extent + 2) {
      const continuation = strip.querySelector(".chapter-continuation");
      if (continuation && !event.repeat) {
        event.preventDefault();
        const destination = continuation.querySelector("span").textContent;
        if (window.confirm(destination + "行きますか？")) continuation.click();
      }
      return;
    }

    const step = Math.round(strip.clientWidth * pageStep);
    const next = { ArrowLeft: position - step, ArrowRight: position + step, Home: 0, End: -extent }[key];
    strip.scrollLeft = Math.max(-extent, Math.min(0, next));
    if (strip.scrollLeft !== position) event.preventDefault();
  }

  function revealLinkedNote() {
    const target = document.getElementById(location.hash.slice(1));
    const section = target?.closest(".chapter-notes");
    if (section) section.open = true;
  }

  function showNote(link) {
    const entry = document.getElementById(link.hash.slice(1));
    if (!entry || typeof dialog.showModal !== "function") return false;
    noteTitle.replaceChildren(...[...entry.querySelector(".note-name").childNodes].map((node) => node.cloneNode(true)));
    noteContext.textContent = entry.closest("details").querySelector(".notes-title").textContent;
    noteContent.replaceChildren();
    for (const description of entry.parentElement.querySelectorAll("dd")) {
      const paragraph = document.createElement("p");
      for (const node of description.childNodes) paragraph.append(node.cloneNode(true));
      noteContent.append(paragraph);
    }
    origin = link;
    dialog.showModal();
    document.body.classList.add("reading-note");
    dialog.scrollTop = 0;
    dialog.querySelector(".reading-strip").scrollLeft = 0;
    return true;
  }

  function updateChapter() {
    updatePending = false;
    const top = readerHeader.getBoundingClientRect().bottom + 60;
    let active;
    for (const chapter of chapters) {
      if (chapter.getBoundingClientRect().top > top) break;
      active = chapter.querySelector(".prose-strip").id;
    }
    if (active === currentChapter) return;
    currentChapter = active;
    for (const link of chapterLinks) {
      if (link.hash === "#" + active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function requestChapterUpdate() {
    if (updatePending) return;
    updatePending = true;
    requestAnimationFrame(updateChapter);
  }

  const linkedDetails = document.getElementById(location.hash.slice(1))?.closest(".chapter-notes");
  for (const notes of document.querySelectorAll(".chapter-notes")) notes.open = notes === linkedDetails;
  revealLinkedNote();
  window.addEventListener("hashchange", revealLinkedNote);
  window.addEventListener("scroll", requestChapterUpdate, { passive: true });
  window.addEventListener("resize", requestChapterUpdate);
  updateChapter();

  document.addEventListener("click", (event) => {
    const ref = event.target.closest("a.note-ref");
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (ref && !modified && showNote(ref)) {
      event.preventDefault();
    }
    const chapterLink = event.target.closest('a[href^="#chapter-"]');
    if (chapterLink && !modified) {
      const strip = document.getElementById(chapterLink.hash.slice(1));
      if (strip) strip.scrollLeft = 0;
    }
    if (contents.open && (!contents.contains(event.target) || event.target.closest(".quick-nav a"))) {
      contents.open = false;
    }
    if (options.open && !options.contains(event.target)) options.open = false;
  });
  for (const [menu, other] of [[options, contents], [contents, options]]) {
    menu.addEventListener("toggle", () => {
      if (menu.open) other.open = false;
    });
  }
  document.addEventListener("keydown", (event) => {
    handleReadingKey(event);
    if (event.key !== "Escape" || dialog.open) return;
    const menu = [options, contents].find((item) => item.open);
    if (!menu) return;
    menu.open = false;
    menu.querySelector("summary").focus();
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("reading-note");
    origin?.focus({ preventScroll: true });
    origin = undefined;
  });
})();
