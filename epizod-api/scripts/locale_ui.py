"""Translate interface copy only, before any user or provider content is added."""
import json,re,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
exclude={'artwork.js','credits.js','data.js','catalog-index.js','expansion.js'}
phrase=re.compile(r'[А-Яа-яЁё]+(?:[ ,.:?!–—«»()/·+\-0-9…]*[А-Яа-яЁё]+)*')
keep={'а-я','А-Я','а-яА-Я','А-Яа-я','А-Яа-яЁё','а-яё','а-яЁё','абвгдежзийклмнопрстуфхцчшщъыьэюя','тело','лост','Я люблю ЛА','Ай лав ЛА','Люблю Лос-Анджелес'}
def phrases():
    return sorted({s for f in (root/'web').glob('*') if f.suffix in ('.html','.js') and f.name not in exclude for s in phrase.findall(f.read_text()) if s not in keep})
def translate(text,translations):
    txt=phrase.sub(lambda m:translations.get(m[0],m[0]),text)
    return txt.replace('lang="ru"','lang="en"').replace('ru_RU','en_US').replace('ru-RU','en-US').replace('>English</button>','>Русский</button>')
