using System.ComponentModel.DataAnnotations;
using Sorrel.Api.Models;

namespace Sorrel.Api.Contracts;

// Request/response JSON shared by public booking and authenticated reservation management endpoints.
public sealed class ReservationRequest
{
    [Required, StringLength(120, MinimumLength = 2)]
    public string Name { get; init; } = "";

    [Required, EmailAddress, StringLength(254)]
    public string Email { get; init; } = "";

    public DateOnly Date { get; init; }

    [Range(1, 8)]
    public int Guests { get; init; }

    [Required]
    public string Time { get; init; } = "";
}

public sealed record AvailabilitySlotResponse(string Time, bool Available);

public sealed record ReservationResponse(
    Guid Id,
    string Name,
    string Email,
    DateOnly Date,
    string Time,
    int Guests,
    string Status,
    DateTime CreatedAtUtc)
{
    public static ReservationResponse From(Reservation reservation) => new(
        reservation.Id,
        reservation.Name,
        reservation.Email,
        reservation.Date,
        reservation.Time.ToString("h:mm tt").ToLowerInvariant(),
        reservation.Guests,
        reservation.Status,
        reservation.CreatedAtUtc);
}

public sealed class ReservationStatusRequest
{
    [Required]
    public string Status { get; init; } = "";
}
