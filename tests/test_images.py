from io import BytesIO

from PIL import Image

from gls_pipeline.images import SURVEYS, fetch_cutout, field_of_view, has_all_bands, is_blank


def picture(left, right):
    image = Image.new("RGB", (20, 20), left)
    image.paste(right, (0, 0, 10, 20))
    return image


NORMAL = picture((20, 20, 20), (200, 180, 160))
NO_GREEN = picture((20, 0, 20), (200, 0, 160))
BLANK = Image.new("RGB", (20, 20), "white")


class FakeSession:
    """Return the prepared pictures one after another."""

    def __init__(self, *images):
        self.images = list(images)

    def get(self, *args, **kwargs):
        buffer = BytesIO()
        self.images.pop(0).save(buffer, "PNG")
        reply = type("Reply", (), {"content": buffer.getvalue(), "raise_for_status": lambda self: None})
        return reply()


def test_field_of_view():
    assert field_of_view(None) == 12.0
    assert field_of_view(1.0) == 12.0
    assert field_of_view(10.0) == 25.0


def test_image_quality():
    assert is_blank(BLANK) and not is_blank(NORMAL)
    assert has_all_bands(NORMAL) and not has_all_bands(NO_GREEN)


def test_fetch_cutout_prefers_a_survey_with_all_bands():
    assert fetch_cutout(0, 0, 12, FakeSession(NORMAL))[0] == SURVEYS[0][0]
    assert fetch_cutout(0, 0, 12, FakeSession(BLANK, NORMAL))[0] == SURVEYS[1][0]
    assert fetch_cutout(0, 0, 12, FakeSession(NO_GREEN, NORMAL))[0] == SURVEYS[1][0]


def test_fetch_cutout_falls_back_to_an_incomplete_image():
    assert fetch_cutout(0, 0, 12, FakeSession(NO_GREEN, BLANK, BLANK))[0] == SURVEYS[0][0]
    assert fetch_cutout(0, 0, 12, FakeSession(BLANK, BLANK, BLANK)) is None
