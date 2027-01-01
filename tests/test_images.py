from PIL import Image

from gls_pipeline.images import field_of_view, is_blank


def test_field_of_view():
    assert field_of_view(None) == 12.0
    assert field_of_view(1.0) == 12.0
    assert field_of_view(10.0) == 25.0


def test_is_blank():
    image = Image.new("RGB", (20, 20), "white")
    assert is_blank(image)
    image.paste("black", (0, 0, 10, 20))
    assert not is_blank(image)
