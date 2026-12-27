using Microsoft.EntityFrameworkCore;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Notifications;

// What the settings on a phone show. The address and the keys never go back.
public record PhoneSettings(
    int? EntryId,
    bool IsAdmin,
    bool Deadline,
    bool YoureIn,
    bool TeamsOpen,
    bool FirstPlace,
    bool Winner,
    bool AdminNews,
    string Stories);

public enum TurnOnResult
{
    Done,
    NotAMember,
    WrongPhone,
    Full
}

// Turning notifications on and off, and the choices of one phone.
//
// A phone proves who it is with its address AND its secret. Only the phone
// itself knows them, so nobody can see or change the settings of another phone.
public class PhoneBook
{
    // Far more than our members need. It stops somebody from filling the table.
    private const int MostPhones = 500;

    private readonly AppDbContext _database;

    public PhoneBook(AppDbContext database)
    {
        _database = database;
    }

    public async Task<PushPhone?> FindAsync(string? endpoint, string? secret, CancellationToken cancellationToken)
    {
        if (!PushAddress.IsReal(endpoint) || string.IsNullOrEmpty(secret))
        {
            return null;
        }

        var phone = await _database.PushPhones
            .FirstOrDefaultAsync(item => item.Endpoint == endpoint, cancellationToken);

        return phone is not null && IsSame(phone.Secret, secret) ? phone : null;
    }

    // isAdmin comes from the login that the API checked, never from the phone.
    public async Task<TurnOnResult> TurnOnAsync(
        string endpoint, string publicKey, string secret, int entryId, bool isAdmin,
        CancellationToken cancellationToken)
    {
        if (!await IsMemberAsync(entryId, cancellationToken))
        {
            return TurnOnResult.NotAMember;
        }

        if (await _database.PushPhones.CountAsync(cancellationToken) >= MostPhones)
        {
            return TurnOnResult.Full;
        }

        // Two taps at the same moment still make one row.
        await _database.Database.ExecuteSqlAsync($"""
            INSERT INTO "PushPhones" ("Id","Endpoint","PublicKey","Secret","IsAdmin","WantsDeadline","WantsYoureIn","WantsTeamsOpen","WantsFirstPlace","WantsWinner","WantsAdminNews","Stories")
            VALUES ({Guid.NewGuid()}, {endpoint}, {publicKey}, {secret}, false, true, true, true, true, true, true, {StoryChoice.All})
            ON CONFLICT ("Endpoint") DO NOTHING
            """, cancellationToken);

        if (await FindAsync(endpoint, secret, cancellationToken) is not { } phone)
        {
            return TurnOnResult.WrongPhone;
        }

        phone.IsAdmin |= isAdmin;
        await SetTeamAsync(phone, entryId, cancellationToken);
        await _database.SaveChangesAsync(cancellationToken);

        return TurnOnResult.Done;
    }

    // False when the team is not a member.
    public async Task<bool> ChangeAsync(
        PushPhone phone, int? entryId, PhoneSettings? choices, CancellationToken cancellationToken)
    {
        if (entryId != phone.FplEntryId)
        {
            if (entryId is { } id && !await IsMemberAsync(id, cancellationToken))
            {
                return false;
            }

            await SetTeamAsync(phone, entryId, cancellationToken);
        }

        if (choices is not null)
        {
            phone.WantsDeadline = choices.Deadline;
            phone.WantsYoureIn = choices.YoureIn;
            phone.WantsTeamsOpen = choices.TeamsOpen;
            phone.WantsFirstPlace = choices.FirstPlace;
            phone.WantsWinner = choices.Winner;
            phone.WantsAdminNews = choices.AdminNews;
            phone.Stories = StoryChoice.IsKnown(choices.Stories) ? choices.Stories : phone.Stories;
        }

        await _database.SaveChangesAsync(cancellationToken);
        return true;
    }

    public Task ForgetAsync(Guid id, CancellationToken cancellationToken) =>
        _database.PushPhones.Where(phone => phone.Id == id).ExecuteDeleteAsync(cancellationToken);

    public static PhoneSettings Show(PushPhone phone) => new(
        phone.FplEntryId, phone.IsAdmin, phone.WantsDeadline, phone.WantsYoureIn, phone.WantsTeamsOpen,
        phone.WantsFirstPlace, phone.WantsWinner, phone.WantsAdminNews, phone.Stories);

    // Whatever this team had already, the phone does not get again. That is for
    // somebody who turns notifications off and on, or changes the team and back.
    private async Task SetTeamAsync(PushPhone phone, int? entryId, CancellationToken cancellationToken)
    {
        phone.FplEntryId = entryId;

        if (entryId is null)
        {
            return;
        }

        await _database.Database.ExecuteSqlAsync($"""
            INSERT INTO "PushSent" ("PhoneId","Message","Kind","FplEntryId","SentAt")
            SELECT {phone.Id}, "Message", min("Kind"), {entryId}, min("SentAt")
            FROM "PushSent" WHERE "FplEntryId" = {entryId} GROUP BY "Message"
            ON CONFLICT DO NOTHING
            """, cancellationToken);
    }

    private Task<bool> IsMemberAsync(int entryId, CancellationToken cancellationToken) =>
        _database.SharksParticipants.AnyAsync(
            member => member.FplEntryId == entryId && member.Status == ParticipantStatus.Approved,
            cancellationToken);

    private static bool IsSame(string saved, string sent) =>
        System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(
            System.Text.Encoding.UTF8.GetBytes(saved), System.Text.Encoding.UTF8.GetBytes(sent));
}
