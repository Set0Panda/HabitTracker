#!/usr/bin/perl
# Adds new UI strings in every language at once.
#   perl tools/add-strings.pl strings.tsv
# strings.tsv: one line per language, tab-separated: <code> <string 1> <string 2> ...
# The "en" line holds the English originals. Every language in i18n.js's LANGS must have a line,
# with the same number of strings. es/fr/de/pt become new rows at the end of i18n.js; every other
# language is appended to the end of lang/<code>.js, so the order stays in step with T_KEYS.
use strict; use warnings;
binmode STDOUT, ":encoding(UTF-8)";
my $tsv = shift or die "usage: perl tools/add-strings.pl strings.tsv\n";
my $root = __FILE__; $root =~ s{[\\/]tools[\\/][^\\/]+$}{}; $root = "." if $root eq __FILE__;

sub slurp { my $f = shift; open(my $h, "<:raw:encoding(UTF-8)", $f) or die "$f: $!"; local $/; <$h> }
sub spew  { my ($f, $t) = @_; open(my $h, ">:raw:encoding(UTF-8)", $f) or die "$f: $!"; print $h $t; close $h }
sub qs    { my $s = shift; $s =~ s/\\/\\\\/g; $s =~ s/"/\\"/g; "\"$s\"" }

my %tr; my $n;
for (split /\r?\n/, slurp($tsv)) {
  next unless /\S/;
  my ($c, @s) = split /\t/;
  $n //= @s; die "$c has ".@s." strings, expected $n\n" if @s != $n;
  die "$c: empty string\n" if grep { !/\S/ } @s;
  $tr{$c} = \@s;
}
my $i18 = slurp("$root/i18n.js");
my ($langs) = $i18 =~ /const LANGS=\{(.*?)\};/ or die "LANGS not found\n";
my @codes = $langs =~ /(\w+):"/g;
my @missing = grep { !$tr{$_} } @codes;
die "missing languages: @missing\n" if @missing;

# Spanish, French, German, Portuguese: rows in i18n.js
my $nl = $i18 =~ /\r\n/ ? "\r\n" : "\n";
my $rows = join "", map { my $j = $_; "[" . join(",", map { qs($tr{$_}[$j]) } qw(en es fr de pt)) . "],$nl" } 0 .. $n - 1;
$i18 =~ s/(\r?\n)\]\);(\s*)$/$1$rows]);$2/ or die "end of i18n.js not found\n";
spew("$root/i18n.js", $i18);

# every other language: its own file
for my $c (grep { !/^(en|es|fr|de|pt)$/ } @codes) {
  my $f = "$root/lang/$c.js"; my $t = slurp($f); my $e = $t =~ /\r\n/ ? "\r\n" : "\n";
  my $add = join "", map { ",$e" . qs($_) } @{ $tr{$c} };
  $t =~ s/("(?:\\.|[^"\\])*")(\r?\n\]\);\s*)$/$1$add$2/ or die "end of $f not found\n";
  spew($f, $t);
}
print "Added $n string(s) in ", scalar(@codes), " languages.\n";
