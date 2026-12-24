"""Numbered evidence marks (UI Phase 3): [E i] in an answer becomes [[n]], n being
the citation shown under the answer, and duplicate evidence shares a number."""

from __future__ import annotations

from src.agents.query_agent import marked_text
from src.query.provenance import assemble_provenance


def test_marked_text_numbers_each_citation_once_per_run():
    numbers = {2: 1, 5: 2, 7: 1}
    text = "Revenue was ETB 9 billion [E2][E5]. Profit rose [E7][E2]. Unused [E9]."
    assert marked_text(text, numbers) == "Revenue was ETB 9 billion[[1]][[2]]. Profit rose[[1]]. Unused."


def test_marked_text_leaves_plain_text_alone():
    assert marked_text("No citations here.", {1: 1}) == "No citations here."
    assert marked_text("", {}) == ""


def test_index_out_maps_each_hit_to_its_citation():
    from src.models.query import ToolName
    from src.query.evidence import EvidenceHit

    def hit(text: str, page: int) -> EvidenceHit:
        return EvidenceHit(
            tool=ToolName.SEMANTIC_SEARCH, document_name="r.pdf", page_number=page, excerpt=text, content_hash=f"h-{text}-{page}"
        )

    hits = [hit("alpha", 1), hit("beta", 2), hit("alpha", 1), hit("gamma", 3)]
    where: list[int | None] = []
    chain = assemble_provenance(hits, max_citations=2, index_out=where)
    assert len(chain.citations) == 2
    # the repeat of hit 0 points at citation 0; the third distinct hit is past the cap
    assert where == [0, 1, 0, None]
