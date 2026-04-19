class CareRecord {
  final String id;
  final DateTime date;
  bool morningFood;
  bool water;
  bool eveningFood;
  bool interaction;
  bool cageCheck;
  List<String> treatsGiven;
  double? weight;
  String? poopNote;
  String? memo;

  CareRecord({
    required this.id,
    required this.date,
    this.morningFood = false,
    this.water = false,
    this.eveningFood = false,
    this.interaction = false,
    this.cageCheck = false,
    this.treatsGiven = const [],
    this.weight,
    this.poopNote,
    this.memo,
  });

  int get checkedCount => [morningFood, water, eveningFood, interaction, cageCheck].where((v) => v).length;

  String get dateKey =>
      '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';

  Map<String, dynamic> toMap() => {
        'id': id,
        'date': date.toIso8601String(),
        'dateKey': dateKey,
        'morningFood': morningFood,
        'water': water,
        'eveningFood': eveningFood,
        'interaction': interaction,
        'cageCheck': cageCheck,
        'treatsGiven': treatsGiven,
        'weight': weight,
        'poopNote': poopNote,
        'memo': memo,
      };

  factory CareRecord.fromMap(Map<String, dynamic> map) => CareRecord(
        id: map['id'] ?? '',
        date: DateTime.parse(map['date']),
        morningFood: map['morningFood'] ?? false,
        water: map['water'] ?? false,
        eveningFood: map['eveningFood'] ?? false,
        interaction: map['interaction'] ?? false,
        cageCheck: map['cageCheck'] ?? false,
        treatsGiven: List<String>.from(map['treatsGiven'] ?? []),
        weight: (map['weight'] as num?)?.toDouble(),
        poopNote: map['poopNote'],
        memo: map['memo'],
      );
}
