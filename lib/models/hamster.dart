const hamsterBreeds = [
  'キンクマ',
  'ゴールデン',
  'ジャンガリアン',
  'ロボロフスキー',
  'キャンベル',
  'チャイニーズ',
  'サファイアブルー',
  'その他',
];

class Hamster {
  final String id;
  String name;
  String breed;
  String? avatarUrl;
  double? latestWeight;
  DateTime? latestWeightDate;
  List<String> treats;
  String? wallpaperUrl;

  Hamster({
    required this.id,
    required this.name,
    this.breed = 'キンクマ',
    this.avatarUrl,
    this.latestWeight,
    this.latestWeightDate,
    this.treats = const [],
    this.wallpaperUrl,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'name': name,
        'breed': breed,
        'avatarUrl': avatarUrl,
        'latestWeight': latestWeight,
        'latestWeightDate': latestWeightDate?.toIso8601String(),
        'treats': treats,
        'wallpaperUrl': wallpaperUrl,
      };

  factory Hamster.fromMap(Map<String, dynamic> map) => Hamster(
        id: map['id'] ?? '',
        name: map['name'] ?? '',
        breed: map['breed'] ?? 'キンクマ',
        avatarUrl: map['avatarUrl'],
        latestWeight: (map['latestWeight'] as num?)?.toDouble(),
        latestWeightDate: map['latestWeightDate'] != null
            ? DateTime.tryParse(map['latestWeightDate'])
            : null,
        treats: List<String>.from(map['treats'] ?? []),
        wallpaperUrl: map['wallpaperUrl'],
      );
}
