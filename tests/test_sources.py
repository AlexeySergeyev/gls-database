from gls_pipeline.sources import number, read_vizier_tsv


def test_number_reads_plain_flagged_and_empty_cells():
    assert number("0.55*") == 0.55
    assert number("0.905measured") == 0.905
    assert number("-6.50000e+00") == -6.5
    assert number("-") is None
    assert number("") is None
    assert number("observed") is None


def test_read_vizier_tsv_skips_comments_units_and_dashes(tmp_path):
    path = tmp_path / "t.tsv"
    path.write_text("#Title: x\n\nName\tz\n \t \n----\t---\nQ1 \t 1.5\n", encoding="utf-8")
    assert read_vizier_tsv(path) == [{"Name": "Q1", "z": "1.5"}]
