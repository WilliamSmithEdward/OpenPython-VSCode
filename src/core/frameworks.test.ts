import { describe, expect, it } from 'vitest';
import { frameworkKeyAt } from './frameworks';
import { Index } from './index';
import { analyzeJinja } from './jinja';
import { openDoc, Service } from './service';

describe('Framework intelligence (FastAPI/Flask, Django, pytest fixtures, Jinja2)', () => {
  it('extracts FastAPI/Flask routes, Django URL names, and template renders', () => {
    const index = new Index();
    const viewsSrc = [
      '@app.get("/users/{user_id}")',
      'async def get_user(user_id: int):',
      '    return render_template("users/detail.html")',
      '',
      'urlpatterns = [',
      '    path("users/", get_user, name="user-list"),',
      ']',
      'url = reverse("user-list")',
    ].join('\n');
    const doc = openDoc('file:///ws/views.py', viewsSrc, 'views');
    index.set(doc.info);

    expect(index.definedKeys('route')).toEqual(['/users/{user_id}']);
    expect(index.definedKeys('url')).toEqual(['user-list']);
    expect(index.keys('url', 'user-list')).toHaveLength(2);

    const urlOff = viewsSrc.indexOf('reverse("user-list")') + 10;
    expect(frameworkKeyAt(doc.info.keys, urlOff)?.name).toBe('user-list');

    const tplOff = viewsSrc.indexOf('users/detail.html') + 2;
    expect(frameworkKeyAt(doc.info.keys, tplOff)?.kind).toBe('template');
  });

  it('infers Django ORM model field types and implicit id/objects members', () => {
    const index = new Index();
    const service = new Service(index);
    const modelsSrc = [
      'class Author(models.Model):',
      '    name = models.CharField(max_length=100)',
      '    active = models.BooleanField(default=True)',
      '',
      'class Book(models.Model):',
      '    title = models.CharField(max_length=200)',
      '    author = models.ForeignKey(Author, on_delete=models.CASCADE)',
      '',
      'def show(b: Book):',
      '    return b.author.name',
    ].join('\n');
    const doc = openDoc('file:///ws/models.py', modelsSrc, 'models');
    index.set(doc.info);

    const authorMembers = index.members('models.Author');
    expect(authorMembers.find((m) => m.name === 'name')?.type).toBe('str');
    expect(authorMembers.find((m) => m.name === 'active')?.type).toBe('bool');
    expect(authorMembers.find((m) => m.name === 'id')?.type).toBe('int');

    const nameHover = service.hover(doc, modelsSrc.indexOf('b.author.name') + 10);
    expect(nameHover?.signature).toContain('Author.name: str');
  });

  it('resolves pytest fixtures from conftest.py in test function parameters', () => {
    const index = new Index();
    const service = new Service(index);
    const conftestSrc = [
      '@pytest.fixture',
      'def db_client() -> str:',
      '    """Provides a test database client."""',
      '    return "db"',
    ].join('\n');
    const testSrc = [
      'def test_query(db_client):',
      '    assert db_client',
    ].join('\n');
    const conftestDoc = openDoc('file:///ws/tests/conftest.py', conftestSrc, 'tests.conftest');
    const testDoc = openDoc('file:///ws/tests/test_db.py', testSrc, 'tests.test_db');
    index.set(conftestDoc.info);
    index.set(testDoc.info);

    const paramHover = service.hover(testDoc, testSrc.indexOf('db_client') + 2);
    expect(paramHover?.signature).toContain('def db_client() -> str');
    expect(paramHover?.summary).toBe('Provides a test database client.');

    const bodyRes = service.resolve(testDoc, testSrc.indexOf('assert db_client') + 8);
    expect(bodyRes?.syms[0]?.fqn).toBe('tests.conftest.db_client');
  });

  it('analyzes Jinja2 templates for blocks, macros, folding ranges, and template links', () => {
    const tpl = [
      '{% extends "base.html" %}',
      '{% block content %}',
      '  {% include "partials/nav.html" %}',
      '  {% if user %}',
      '    <h1>{{ user.name }}</h1>',
      '  {% endif %}',
      '{% endblock %}',
    ].join('\n');
    const info = analyzeJinja(tpl);
    expect(info.symbols.map((s) => s.name)).toEqual(['content']);
    expect(info.folds.length).toBe(2);
    expect(info.links.map((l) => l.template)).toEqual(['base.html', 'partials/nav.html']);
  });
});
